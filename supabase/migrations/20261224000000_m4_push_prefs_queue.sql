-- 拍拍 — M4（2026-12-24）：推播分類開關、勿擾時段、每日上限＋推播佇列（只推播、不進 App 內通知列表）
-- 只新增表、欄位、函式；全部是 create／create or replace／upsert。
--
-- 分類（設定 › 通知）：
--   interact 互動（表情、留言、聊天／@提到我、敲一下、加入申請）— 不算每日上限、會合併
--   friends  朋友動態（朋友剛拍了、夥伴開始／完成、有人加入旅程）
--   streak   提醒與連續（連續快斷了、好幾天沒來、註冊後還沒拍第一張）
--   recap    回顧（每週／每月回顧好了）
--   journey  旅程（快結束了、結束了寫最後感想、房主出了小測驗）
-- 規則：
--   - 勿擾時段（預設 22:00–08:00，照 profiles.timezone；沒設就 Asia/Taipei）：
--     互動／旅程延到勿擾結束才送（同一房間合併成一則）；朋友動態直接略過；提醒類照各自的時間窗（本來就避開晚上）。
--   - 每日上限（預設 3）：互動以外的推播，照使用者當地的一天計算。
--   - 封鎖的人的動作不推播；收件人沒有任何推播裝置就不建。
--   - 每日提醒（room_members.reminder_time）是使用者自己設定的時間：不受分類、勿擾、上限影響。

-- ───────── 使用者的推播偏好 ─────────
create table if not exists public.push_prefs (
  user_id uuid primary key,
  -- {"interact": true, "friends": true, "streak": true, "recap": true, "journey": true}；沒寫的分類＝開
  categories jsonb not null default '{}'::jsonb,
  quiet_enabled boolean not null default true,
  quiet_start time not null default '22:00',
  quiet_end time not null default '08:00',
  daily_cap int not null default 3 check (daily_cap between 1 and 10),
  -- 推播文字的語言（App 設定的語言）；null＝繁體中文
  locale text check (locale is null or locale in ('zh-Hant', 'en')),
  updated_at timestamptz not null default now()
);
alter table public.push_prefs enable row level security;
create policy push_prefs_select on public.push_prefs for select to authenticated using (user_id = (select auth.uid()));
-- 寫入一律走 set_push_prefs（驗證欄位、合併 categories）

create or replace function public.set_push_prefs(p jsonb)
returns public.push_prefs language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  cur push_prefs;
  cats jsonb;
  k text;
begin
  if me is null then raise exception '請先登入'; end if;
  insert into push_prefs (user_id) values (me) on conflict (user_id) do nothing;
  select * into cur from push_prefs where user_id = me for update;
  cats := cur.categories;
  if p ? 'categories' and jsonb_typeof(p -> 'categories') = 'object' then
    for k in select jsonb_object_keys(p -> 'categories') loop
      if k not in ('interact', 'friends', 'streak', 'recap', 'journey') then raise exception '不認得的通知分類：%', k; end if;
      if jsonb_typeof(p -> 'categories' -> k) <> 'boolean' then raise exception '分類開關要是 true／false'; end if;
      cats := cats || jsonb_build_object(k, p -> 'categories' -> k);
    end loop;
  end if;
  update push_prefs set
    categories = cats,
    quiet_enabled = coalesce((p ->> 'quiet_enabled')::boolean, quiet_enabled),
    quiet_start = coalesce((p ->> 'quiet_start')::time, quiet_start),
    quiet_end = coalesce((p ->> 'quiet_end')::time, quiet_end),
    daily_cap = coalesce((p ->> 'daily_cap')::int, daily_cap),
    locale = case when p ? 'locale' then nullif(p ->> 'locale', '') else locale end,
    updated_at = now()
  where user_id = me
  returning * into cur;
  return cur;
end;
$$;
grant execute on function public.set_push_prefs(jsonb) to authenticated;

-- ───────── 內部函式：放在沒有對外開放的 schema（PostgREST 只開 public；authenticated 沒有 usage）─────────
-- 一般使用者叫不到（不能假冒別人發推播）；trigger 與 cron 用 security definer 的函式呼叫。
create schema if not exists paipai_private;

create or replace function paipai_private.push_tz(p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select timezone from profiles where id = p_user), 'Asia/Taipei');
$$;

-- 這個分類開著嗎（沒有偏好那一列＝全開）
create or replace function paipai_private.push_pref_on(p_user uuid, p_category text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select (categories ->> p_category)::boolean from push_prefs where user_id = p_user), true);
$$;

-- p_at 這一刻，收件人在勿擾時段裡嗎
create or replace function paipai_private.in_quiet_hours(p_user uuid, p_at timestamptz default now())
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  q record;
  t time;
begin
  select coalesce(pp.quiet_enabled, true) as on_, coalesce(pp.quiet_start, '22:00'::time) as s, coalesce(pp.quiet_end, '08:00'::time) as e
    into q
  from (select 1) x left join push_prefs pp on pp.user_id = p_user;
  if not q.on_ or q.s = q.e then return false; end if;
  t := (p_at at time zone paipai_private.push_tz(p_user))::time;
  if q.s < q.e then return t >= q.s and t < q.e; end if;
  return t >= q.s or t < q.e;
end;
$$;

-- 勿擾時段在 p_at 之後什麼時候結束（加 0～15 分鐘的錯開，免得大家同一秒一起響）
create or replace function paipai_private.quiet_ends_at(p_user uuid, p_at timestamptz default now())
returns timestamptz language plpgsql stable security definer set search_path = public as $$
declare
  tz text := paipai_private.push_tz(p_user);
  e time := coalesce((select quiet_end from push_prefs where user_id = p_user), '08:00'::time);
  local_now timestamp := p_at at time zone tz;
  cand timestamp := local_now::date + e;
begin
  if cand <= local_now then cand := cand + interval '1 day'; end if;
  return (cand at time zone tz) + make_interval(mins => floor(random() * 15)::int);
end;
$$;

-- ───────── 推播佇列＋紀錄 ─────────
-- 每一則（不經過 notifications 的）推播都有一列；經過 notifications 但算上限的（朋友動態）也記一列 status = 'sent'。
-- 沒有 policy＝App 讀寫不到，只給 trigger／cron 與 Edge Function（service role）用。
create table if not exists public.push_queue (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  category text not null check (category in ('interact', 'friends', 'streak', 'recap', 'journey')),
  topic text not null check (char_length(topic) between 1 and 40),
  room_id uuid,
  sender_id uuid,
  -- 文字用的參數（名字、房名、天數…）；actors＝合併時的名字清單
  params jsonb not null default '{}'::jsonb,
  -- 同一件事只送一次（例如 "streak:<user>:2026-12-24"）
  dedupe_key text unique,
  -- 還沒送出時，同一個 key 的新事件併進這一列（count＋1）
  collapse_key text,
  count int not null default 1,
  scheduled_for timestamptz not null default now(),
  expires_at timestamptz,
  status text not null default 'pending' check (status in ('pending', 'sent', 'skipped')),
  skip_reason text,
  notification_id uuid,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists push_queue_due_idx on public.push_queue (scheduled_for) where status = 'pending';
create index if not exists push_queue_user_idx on public.push_queue (user_id, sent_at desc);
create index if not exists push_queue_collapse_idx on public.push_queue (user_id, collapse_key) where status = 'pending';
alter table public.push_queue enable row level security;

-- 收件人當地「今天」已經送了幾則算上限的推播
create or replace function paipai_private.push_sent_today(p_user uuid, p_at timestamptz default now())
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from push_queue
  where user_id = p_user and status = 'sent' and category <> 'interact'
    and sent_at >= ((p_at at time zone paipai_private.push_tz(p_user))::date::timestamp at time zone paipai_private.push_tz(p_user));
$$;

create or replace function paipai_private.push_cap_reached(p_user uuid, p_at timestamptz default now())
returns boolean language sql stable security definer set search_path = public as $$
  select paipai_private.push_sent_today(p_user, p_at) >= coalesce((select daily_cap from push_prefs where user_id = p_user), 3);
$$;

-- 兩個人之間有沒有封鎖（任一方）
create or replace function paipai_private.push_blocked(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select p_a is not null and p_b is not null and exists (
    select 1 from blocks b where (b.blocker_id = p_a and b.blocked_id = p_b) or (b.blocker_id = p_b and b.blocked_id = p_a));
$$;

-- 叫 Edge Function 送出（沒有 pg_net／沒設定就安靜略過；本機測試也走這裡）
create or replace function paipai_private.push_http(p_body jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  fn_url text;
  secret text;
begin
  if not exists (select 1 from pg_extension where extname = 'pg_net') then return; end if;
  select value into fn_url from app_config where key = 'push_function_url';
  select value into secret from app_config where key = 'push_secret';
  if fn_url is null or secret is null then return; end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3)'
    using fn_url, p_body, jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', secret);
end;
$$;

-- 真正送出一列（時間到了才呼叫）：再檢查一次分類、勿擾、上限、過期
create or replace function paipai_private.dispatch_push(p_id uuid, p_at timestamptz default now())
returns text language plpgsql security definer set search_path = public as $$
declare
  q push_queue;
begin
  select * into q from push_queue where id = p_id and status = 'pending' for update skip locked;
  if not found then return 'gone'; end if;
  if q.expires_at is not null and q.expires_at < p_at then
    update push_queue set status = 'skipped', skip_reason = 'expired' where id = q.id;
    return 'expired';
  end if;
  if not paipai_private.push_pref_on(q.user_id, q.category) then
    update push_queue set status = 'skipped', skip_reason = 'pref' where id = q.id;
    return 'pref';
  end if;
  if paipai_private.in_quiet_hours(q.user_id, p_at) then
    if q.category = 'friends' then
      update push_queue set status = 'skipped', skip_reason = 'quiet' where id = q.id;
      return 'quiet';
    end if;
    update push_queue set scheduled_for = paipai_private.quiet_ends_at(q.user_id, p_at) where id = q.id;
    return 'deferred';
  end if;
  if q.category <> 'interact' and paipai_private.push_cap_reached(q.user_id, p_at) then
    update push_queue set status = 'skipped', skip_reason = 'cap' where id = q.id;
    return 'cap';
  end if;
  update push_queue set status = 'sent', sent_at = p_at where id = q.id;
  perform paipai_private.push_http(jsonb_build_object('push_id', q.id));
  return 'sent';
end;
$$;

-- 排一則推播。回傳那一列的 id（被規則擋掉＝null）。
--   p_delay：互動類先等一下，讓連續的表情／留言併成一則
--   p_ttl：多久以後就不用送了（例如「連續快斷了」過了當天就沒意義）
create or replace function paipai_private.enqueue_push(
  p_user uuid, p_category text, p_topic text,
  p_room uuid default null, p_sender uuid default null, p_params jsonb default '{}'::jsonb,
  p_dedupe text default null, p_collapse text default null,
  p_delay interval default interval '0', p_ttl interval default null, p_at timestamptz default now())
returns uuid language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
  who text;
  at_ timestamptz := p_at + p_delay;
begin
  if p_user is null or p_user = p_sender then return null; end if;
  if not paipai_private.push_pref_on(p_user, p_category) then return null; end if;
  if paipai_private.push_blocked(p_user, p_sender) then return null; end if;
  if not public.has_push_target(p_user) then return null; end if;
  if p_dedupe is not null and exists (select 1 from push_queue where dedupe_key = p_dedupe) then return null; end if;
  if p_sender is not null then select display_name into who from profiles where id = p_sender; end if;

  -- 合併：同一個 key 還沒送出 → 數量＋1、名字加進 actors（最多記 5 個）
  if p_collapse is not null then
    select id into rid from push_queue
    where user_id = p_user and collapse_key = p_collapse and status = 'pending'
    order by created_at desc limit 1 for update;
    if found then
      update push_queue set
        count = count + 1,
        params = params || p_params || jsonb_build_object('actors',
          case when who is null or coalesce(params -> 'actors', '[]'::jsonb) ? who or jsonb_array_length(coalesce(params -> 'actors', '[]'::jsonb)) >= 5
            then coalesce(params -> 'actors', '[]'::jsonb)
            else coalesce(params -> 'actors', '[]'::jsonb) || to_jsonb(who) end),
        sender_id = coalesce(p_sender, sender_id)
      where id = rid;
      return rid;
    end if;
  end if;

  if paipai_private.in_quiet_hours(p_user, at_) then
    if p_category = 'friends' then return null; end if;
    at_ := paipai_private.quiet_ends_at(p_user, at_);
  end if;

  insert into push_queue (user_id, category, topic, room_id, sender_id, params, dedupe_key, collapse_key, scheduled_for, expires_at)
    values (p_user, p_category, left(p_topic, 40), p_room, p_sender,
      p_params || case when who is null then '{}'::jsonb else jsonb_build_object('actors', jsonb_build_array(who)) end,
      p_dedupe, p_collapse, at_, case when p_ttl is null then null else p_at + p_ttl end)
  on conflict (dedupe_key) do nothing
  returning id into rid;
  if rid is null then return null; end if;
  if at_ <= p_at then perform paipai_private.dispatch_push(rid, p_at); end if;
  return rid;
end;
$$;

-- 每分鐘：時間到的送出
create or replace function paipai_private.push_tick(p_at timestamptz default now())
returns int language plpgsql security definer set search_path = public as $$
declare
  r record;
  n int := 0;
begin
  for r in select id from push_queue where status = 'pending' and scheduled_for <= p_at order by scheduled_for limit 500 loop
    if paipai_private.dispatch_push(r.id, p_at) = 'sent' then n := n + 1; end if;
  end loop;
  return n;
end;
$$;
