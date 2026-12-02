-- 同航 OAR — v3 功能（WORKBOOK P 區，2026-12-02 使用者需求）
-- 目標模式、不設期限、達標結束、封面照片、個人任務、紀錄照片、聊天室、敲提醒與通知、推播訂閱。

-- ───────────── rooms：目標模式、期限、封面照片 ─────────────
alter table public.rooms
  add column goal_mode text not null default 'total'
    check (goal_mode in ('total', 'per_member', 'individual', 'none')),
  add column ends_on_goal boolean not null default false,
  add column cover_photo text check (cover_photo is null or char_length(cover_photo) <= 300);
alter table public.rooms alter column end_date drop not null;
alter table public.rooms drop constraint if exists rooms_check;
alter table public.rooms add constraint rooms_end_after_start check (end_date is null or end_date >= start_date);
grant update (goal_mode, goal_type, ends_on_goal, cover_photo) on public.rooms to authenticated;

-- ───────────── tasks：個人任務（owner_id 有值 = 只屬於那個人） ─────────────
alter table public.tasks add column owner_id uuid references public.profiles (id) on delete cascade;
-- 個人任務只算個人進度，不推動共同的船
alter table public.tasks add constraint tasks_personal_not_shared check (owner_id is null or not counts_toward_room);
drop policy tasks_insert on public.tasks;
drop policy tasks_update on public.tasks;
drop policy tasks_delete on public.tasks;
create policy tasks_insert on public.tasks for insert to authenticated
  with check (
    created_by = auth.uid() and public.is_room_active(room_id) and (
      (owner_id is null and public.is_room_admin(room_id))
      or (owner_id = auth.uid() and public.is_room_member(room_id))
    )
  );
create policy tasks_update on public.tasks for update to authenticated
  using ((owner_id is null and public.is_room_admin(room_id)) or owner_id = auth.uid())
  with check ((owner_id is null and public.is_room_admin(room_id)) or owner_id = auth.uid());
create policy tasks_delete on public.tasks for delete to authenticated
  using ((owner_id is null and public.is_room_admin(room_id)) or owner_id = auth.uid());
revoke update on public.tasks from authenticated;
grant update (title, description, target_value, target_period, unit, counts_toward_room) on public.tasks to authenticated;

-- ───────────── task_records：照片 ─────────────
alter table public.task_records add column photo text check (photo is null or char_length(photo) <= 300);
grant update (photo) on public.task_records to authenticated;

-- ───────────── room_members：通知設定 ─────────────
alter table public.room_members
  add column notify_prefs jsonb not null default '{"started": true, "done": true, "chat": true}';
grant update (notify_prefs) on public.room_members to authenticated;

-- ───────────── 動態：新增「今日達標」類型（前端在紀錄讓當天達標時寫入） ─────────────
alter table public.activity_logs drop constraint activity_logs_activity_type_check;
alter table public.activity_logs add constraint activity_logs_activity_type_check check (activity_type in (
  'joined', 'task_started', 'task_completed', 'record_added', 'journal_shared',
  'milestone', 'mission_updated', 'rest_day', 'journey_ended', 'daily_done'));
drop policy activity_insert on public.activity_logs;
create policy activity_insert on public.activity_logs for insert to authenticated
  with check (
    user_id = auth.uid() and public.is_room_member(room_id)
    and activity_type in ('record_added', 'task_completed', 'journal_shared', 'milestone', 'mission_updated', 'rest_day', 'daily_done')
  );

-- ───────────── 聊天室 ─────────────
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  content text not null default '' check (char_length(content) <= 2000),
  photo text check (photo is null or char_length(photo) <= 300),
  created_at timestamptz not null default now(),
  check (char_length(content) > 0 or photo is not null)
);
create index on public.messages (room_id, created_at desc);
alter table public.messages enable row level security;
create policy messages_select on public.messages for select to authenticated using (public.is_room_member(room_id));
create policy messages_insert on public.messages for insert to authenticated
  with check (user_id = auth.uid() and public.is_room_member(room_id));
create policy messages_delete on public.messages for delete to authenticated using (user_id = auth.uid());
revoke update on public.messages from authenticated;
create trigger messages_created_at before insert on public.messages for each row execute function public.force_created_at();

-- ───────────── 通知（敲提醒、夥伴開始／達標、聊天） ─────────────
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  sender_id uuid references public.profiles (id) on delete cascade,
  target_user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('nudge', 'started', 'done', 'chat')),
  body text not null default '' check (char_length(body) <= 200),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index on public.notifications (target_user_id, created_at desc);
alter table public.notifications enable row level security;
create policy notifications_select on public.notifications for select to authenticated
  using (target_user_id = auth.uid() or sender_id = auth.uid());
-- 前端只能自己送「敲一下」給同房間的其他人；其他類型由 trigger 產生
create policy notifications_insert on public.notifications for insert to authenticated
  with check (
    kind = 'nudge' and sender_id = auth.uid() and target_user_id <> auth.uid()
    and public.is_room_member(room_id)
    and exists (select 1 from public.room_members m where m.room_id = notifications.room_id and m.user_id = notifications.target_user_id)
  );
create policy notifications_update on public.notifications for update to authenticated
  using (target_user_id = auth.uid()) with check (target_user_id = auth.uid());
create policy notifications_delete on public.notifications for delete to authenticated using (target_user_id = auth.uid());
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;
create trigger notifications_created_at before insert on public.notifications for each row execute function public.force_created_at();

-- 敲提醒限制：同一人對同一人 10 分鐘內只能敲一次
create or replace function public.limit_nudges()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'nudge' and exists (
    select 1 from notifications
    where kind = 'nudge' and sender_id = new.sender_id and target_user_id = new.target_user_id
      and created_at > now() - interval '10 minutes'
  ) then
    raise exception '剛剛已經敲過了，過一會兒再試吧。';
  end if;
  return new;
end;
$$;
create trigger notifications_limit_nudges before insert on public.notifications for each row execute function public.limit_nudges();

-- 動態 → 通知其他成員（依各自的 notify_prefs）
create or replace function public.notify_from_activity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  pref text;
  who text;
  body text;
begin
  if new.activity_type = 'task_started' then pref := 'started';
  elsif new.activity_type = 'daily_done' then pref := 'done';
  else return new;
  end if;
  select display_name into who from profiles where id = new.user_id;
  body := case pref
    when 'started' then coalesce(who, '夥伴') || ' 開始了「' || coalesce(new.metadata ->> 'taskTitle', '任務') || '」'
    else coalesce(who, '夥伴') || ' 完成了今天的「' || coalesce(new.metadata ->> 'taskTitle', '目標') || '」'
  end;
  insert into notifications (room_id, sender_id, target_user_id, kind, body)
    select new.room_id, new.user_id, m.user_id, pref, left(body, 200)
    from room_members m
    where m.room_id = new.room_id and m.user_id <> new.user_id and coalesce((m.notify_prefs ->> pref)::boolean, true);
  return new;
end;
$$;
create trigger activity_notify after insert on public.activity_logs for each row execute function public.notify_from_activity();

-- 聊天訊息 → 通知其他成員
create or replace function public.notify_from_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare who text;
begin
  select display_name into who from profiles where id = new.user_id;
  insert into notifications (room_id, sender_id, target_user_id, kind, body)
    select new.room_id, new.user_id, m.user_id, 'chat',
      left(coalesce(who, '夥伴') || '：' || case when char_length(new.content) > 0 then new.content else '傳了一張照片' end, 200)
    from room_members m
    where m.room_id = new.room_id and m.user_id <> new.user_id and coalesce((m.notify_prefs ->> 'chat')::boolean, true);
  return new;
end;
$$;
create trigger messages_notify after insert on public.messages for each row execute function public.notify_from_message();

-- ───────────── 推播訂閱（Web Push） ─────────────
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
create policy push_select on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
create policy push_insert on public.push_subscriptions for insert to authenticated with check (user_id = auth.uid());
create policy push_delete on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());
create policy push_update on public.push_subscriptions for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 伺服器設定（VAPID 金鑰、推播密語）：沒有任何登入角色可讀
create table public.app_config (key text primary key, value text not null);
alter table public.app_config enable row level security;
revoke all on public.app_config from anon, authenticated;

-- 前端取得推播公鑰
create or replace function public.vapid_public_key()
returns text language sql stable security definer set search_path = public as $$
  select value from app_config where key = 'vapid_public';
$$;
revoke all on function public.vapid_public_key() from public, anon;
grant execute on function public.vapid_public_key() to authenticated;

-- 通知 → 呼叫 Edge Function 送推播（需要 pg_net；本機測試沒有就略過）
create or replace function public.push_notification()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  fn_url text;
  secret text;
begin
  if not exists (select 1 from pg_extension where extname = 'pg_net') then return new; end if;
  select value into fn_url from app_config where key = 'push_function_url';
  select value into secret from app_config where key = 'push_secret';
  if fn_url is null or secret is null then return new; end if;
  if not exists (select 1 from push_subscriptions where user_id = new.target_user_id) then return new; end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3)'
    using fn_url,
      jsonb_build_object('notification_id', new.id),
      jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', secret);
  return new;
end;
$$;
create trigger notifications_push after insert on public.notifications for each row execute function public.push_notification();

-- ───────────── 達標自動結束旅程（ends_on_goal） ─────────────
create or replace function public.end_room_on_goal()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.end_room_on_goal_check(new.room_id, new.user_id);
  return new;
end;
$$;

-- ───────────── 共同進度（依目標模式；individual 以「各自完成率平均」換算） ─────────────
drop view if exists public.room_progress;
create or replace view public.room_progress_all as
with base as (
  select r.*,
    (select count(*) from room_members m where m.room_id = r.id) as member_count,
    greatest(1, (coalesce(r.end_date, current_date) - r.start_date) + 1) as days
  from rooms r
),
counted as (
  select b.id as room_id,
    coalesce((select sum(t.value) from task_records t join tasks k on k.id = t.task_id
              where t.room_id = b.id and k.counts_toward_room), 0) as total_value,
    (select count(*) from checklist_items c join tasks k on k.id = c.task_id
      where c.room_id = b.id and c.user_id is null and k.counts_toward_room and c.is_completed) as done_items,
    (select count(*) from checklist_items c join tasks k on k.id = c.task_id
      where c.room_id = b.id and c.user_id is null and k.counts_toward_room) as all_items
  from base b
)
select b.id as room_id, b.goal_mode, b.goal_type, b.goal_unit,
  case
    when b.goal_mode = 'none' then 0
    when b.goal_type = 'checklist' then c.done_items
    else c.total_value
  end as completed,
  case
    when b.goal_mode = 'none' then 0
    when b.goal_type = 'checklist' then greatest(1, c.all_items)
    when b.goal_mode = 'per_member' then b.goal_target * greatest(1, b.member_count)
    when b.goal_mode = 'individual' then coalesce((
      select sum(coalesce(g.target_value, k.target_value) * b.days)
      from room_members m
      join tasks k on k.room_id = b.id and k.counts_toward_room and k.owner_id is null
      left join personal_goals g on g.task_id = k.id and g.user_id = m.user_id and g.active
      where m.room_id = b.id
    ), 0)
    else b.goal_target
  end as target
from base b join counted c on c.room_id = b.id;
alter view public.room_progress_all set (security_invoker = true);

-- 給 trigger 用（security definer 函式內查詢，不受 RLS）
create trigger records_end_on_goal after insert on public.task_records for each row execute function public.end_room_on_goal();

create or replace function public.end_room_on_goal_checklist()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.is_completed and not coalesce(old.is_completed, false) then
    perform public.end_room_on_goal_check(new.room_id, coalesce(new.completed_by, auth.uid()));
  end if;
  return new;
end;
$$;
create or replace function public.end_room_on_goal_check(p_room uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  r rooms%rowtype;
  p record;
begin
  select * into r from rooms where id = p_room;
  if not found or r.status <> 'active' or not r.ends_on_goal or r.goal_mode = 'none' then return; end if;
  select completed, target into p from room_progress_all where room_id = r.id;
  if p.target > 0 and p.completed >= p.target then
    update rooms set status = 'ended' where id = r.id;
    delete from task_sessions where room_id = r.id;
    insert into activity_logs (room_id, user_id, activity_type, metadata)
      values (r.id, p_user, 'journey_ended', jsonb_build_object('reason', 'goal'));
  end if;
end;
$$;
create trigger checklist_end_on_goal after update on public.checklist_items for each row execute function public.end_room_on_goal_checklist();
revoke execute on function public.end_room_on_goal(), public.end_room_on_goal_checklist(), public.end_room_on_goal_check(uuid, uuid),
  public.notify_from_activity(), public.notify_from_message(), public.push_notification(), public.limit_nudges() from public, anon, authenticated;
grant select on public.room_progress_all to authenticated;

-- ───────────── create_room：支援新欄位 ─────────────
create or replace function public.create_room(p jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  new_room uuid := coalesce((p ->> 'id')::uuid, gen_random_uuid());
  t jsonb;
  task_id uuid;
  item text;
  idx int;
  v_goal numeric;
begin
  if me is null then raise exception '請先登入'; end if;

  insert into rooms (id, name, description, cover, cover_photo, mission, motivation, hoped_change, expected_outcome,
    start_date, end_date, goal_mode, goal_type, goal_unit, goal_target, ends_on_goal, invite_code, member_limit, created_by)
  values (
    new_room, p ->> 'name', coalesce(p ->> 'description', ''), coalesce(p ->> 'cover', 'boat'), nullif(p ->> 'coverPhoto', ''),
    p ->> 'mission', p ->> 'motivation', coalesce(p ->> 'hopedChange', ''), coalesce(p ->> 'expectedOutcome', ''),
    (p ->> 'startDate')::date, nullif(p ->> 'endDate', '')::date, coalesce(p ->> 'goalMode', 'total'), p ->> 'goalType', p ->> 'goalUnit',
    greatest(coalesce((p ->> 'goalTarget')::numeric, 1), 0.0001), coalesce((p ->> 'endsOnGoal')::boolean, false),
    generate_invite_code(), coalesce((p ->> 'memberLimit')::int, 8), me
  );
  insert into room_members (room_id, user_id, role) values (new_room, me, 'admin');

  for t in select * from jsonb_array_elements(coalesce(p -> 'tasks', '[]'::jsonb)) loop
    insert into tasks (id, room_id, title, description, tracking_type, target_value, target_period, unit, counts_toward_room, created_by)
    values (
      coalesce((t ->> 'id')::uuid, gen_random_uuid()), new_room, t ->> 'title', coalesce(t ->> 'description', ''),
      t ->> 'trackingType', coalesce((t ->> 'targetValue')::numeric, 0), coalesce(t ->> 'targetPeriod', 'daily'),
      case when t ->> 'trackingType' = 'time' then '分鐘' else coalesce(t ->> 'unit', '') end,
      coalesce((t ->> 'countsTowardRoom')::boolean, false), me
    ) returning id into task_id;
    idx := 0;
    for item in select jsonb_array_elements_text(coalesce(t -> 'checklist', '[]'::jsonb)) loop
      insert into checklist_items (room_id, task_id, user_id, title, sort_order) values (new_room, task_id, null, item, idx);
      idx := idx + 1;
    end loop;
  end loop;

  if p ->> 'goalType' = 'checklist' then
    select count(*) into v_goal from checklist_items c join tasks k on k.id = c.task_id
      where c.room_id = new_room and c.user_id is null and k.counts_toward_room;
    if v_goal > 0 then update rooms set goal_target = v_goal where id = new_room; end if;
  end if;

  insert into activity_logs (room_id, user_id, activity_type) values (new_room, me, 'joined');
  return new_room;
end;
$$;

-- ───────────── 照片儲存（Supabase Storage；本機測試沒有 storage schema 就略過） ─────────────
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      values ('photos', 'photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
      on conflict (id) do nothing;
    -- 路徑格式：{room_id}/{user_id}/{檔名}
    execute $p$create policy photos_select on storage.objects for select to authenticated
      using (bucket_id = 'photos' and public.is_room_member(((storage.foldername(name))[1])::uuid))$p$;
    execute $p$create policy photos_insert on storage.objects for insert to authenticated
      with check (bucket_id = 'photos' and (storage.foldername(name))[2] = auth.uid()::text
        and public.is_room_member(((storage.foldername(name))[1])::uuid))$p$;
    execute $p$create policy photos_delete on storage.objects for delete to authenticated
      using (bucket_id = 'photos' and (storage.foldername(name))[2] = auth.uid()::text)$p$;
  end if;
end;
$$;

-- ───────────── Realtime ─────────────
alter publication supabase_realtime add table public.messages, public.notifications;
