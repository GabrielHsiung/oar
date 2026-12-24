-- 拍拍 — M4（2026-12-24）：推播事件（互動、朋友動態、旅程、提醒與連續、回顧）＋排程
-- 只有 create／create or replace／trigger／cron.schedule（同名覆蓋）。需要 20261224000000、20261224000100。
--
-- 既有的 notifications → push_notification() 改成先看分類開關與勿擾時段：
--   互動／旅程在勿擾時段 → 延到勿擾結束、同一房間併成一則（quiet_digest）；朋友動態在勿擾時段或超過每日上限 → 只留在 App 裡。
-- 新的推播（不寫進 notifications、App 內通知列表不會多東西）一律走 paipai_private.enqueue_push：
--   互動：有人對我的照片按表情（reaction）、留言（comment）、在我留言過的貼文回覆（comment_reply）、為我加油（cheer）
--   朋友動態：有人加入我的旅程（joined）
--   旅程：快結束了（ending_soon，剩 2 天）、結束了（journey_ended → 寫最後感想）、有人寫了最後感想（reflection_shared，見 0100）
--   提醒與連續：註冊後還沒拍第一張（never_posted，第 1、3 天）、好幾天沒來（inactive，第 3、7、14 天）、連續快斷了（streak_risk）
--   回顧：每週（週日晚上）、每月（1 號）

-- ───────── 既有通知的分類 ─────────
create or replace function paipai_private.notification_category(p_kind text, p_topic text, p_sender uuid)
returns text language sql immutable as $$
  select case
    when p_topic in ('join_request', 'join_approved', 'join_rejected') then 'interact'
    when p_topic = 'quiz' then 'journey'
    when p_topic is not null then 'journey'
    when p_kind = 'nudge' and p_sender is null then null   -- 每日提醒：使用者自己設的時間，不受分類影響
    when p_kind in ('nudge', 'chat') then 'interact'
    when p_kind in ('started', 'done') then 'friends'
    else 'interact'
  end;
$$;

create or replace function public.push_notification()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  cat text := paipai_private.notification_category(new.kind, new.topic, new.sender_id);
begin
  -- 關掉「敲一下推播」的人：通知照樣留在 App 裡，只是不推播
  if new.kind = 'nudge' and new.sender_id is not null
     and exists (select 1 from profiles where id = new.target_user_id and not nudge_push) then
    return new;
  end if;
  if not public.has_push_target(new.target_user_id) then return new; end if;
  if cat is not null then
    if not paipai_private.push_pref_on(new.target_user_id, cat) then return new; end if;
    if paipai_private.in_quiet_hours(new.target_user_id) then
      if cat = 'friends' then return new; end if;
      perform paipai_private.enqueue_push(new.target_user_id, cat, 'quiet_digest', new.room_id, new.sender_id,
        jsonb_build_object('kind', new.kind, 'topic', new.topic, 'body', new.body, 'notification_id', new.id),
        null, 'quiet:' || new.room_id);
      return new;
    end if;
    if cat = 'friends' then
      if paipai_private.push_cap_reached(new.target_user_id) then return new; end if;
      insert into push_queue (user_id, category, topic, room_id, sender_id, status, sent_at, notification_id)
        values (new.target_user_id, cat, new.kind, new.room_id, new.sender_id, 'sent', now(), new.id);
    end if;
  end if;
  perform paipai_private.push_http(jsonb_build_object('notification_id', new.id));
  return new;
exception when others then
  -- 推播是附加功能：出錯也不能讓通知存不進去
  raise warning 'push_notification: %', sqlerrm;
  return new;
end;
$$;

-- 「朋友剛拍了」：加上分類開關、勿擾、每日上限（其他規則和 M3 一樣）
create or replace function public.notify_friend_posted(p_room uuid, p_sender uuid, p_what text)
returns void language plpgsql security definer set search_path = public as $$
declare
  who text;
  room_name text;
  m record;
begin
  -- security definer 裡 current_user 永遠是擁有者：改用「只能從 trigger 裡呼叫」擋掉使用者直接 RPC
  if pg_trigger_depth() = 0 then raise exception '不能直接呼叫'; end if;
  select name into room_name from rooms where id = p_room and status = 'active';
  if room_name is null then return; end if;
  select display_name into who from profiles where id = p_sender;
  for m in
    select rm.user_id from room_members rm
    where rm.room_id = p_room
      and rm.user_id <> p_sender
      and coalesce((rm.notify_prefs ->> 'posted')::boolean, true)
      and not paipai_private.push_blocked(rm.user_id, p_sender)
      and not exists (
        select 1 from friend_post_pushes f
        where f.sender_id = p_sender and f.room_id = p_room and f.target_user_id = rm.user_id
          and f.created_at > now() - interval '30 minutes'
      )
      and public.has_push_target(rm.user_id)
      and paipai_private.push_pref_on(rm.user_id, 'friends')
      and not paipai_private.in_quiet_hours(rm.user_id)
      and not paipai_private.push_cap_reached(rm.user_id)
  loop
    insert into friend_post_pushes (room_id, sender_id, target_user_id) values (p_room, p_sender, m.user_id);
    insert into push_queue (user_id, category, topic, room_id, sender_id, status, sent_at)
      values (m.user_id, 'friends', 'friend_posted', p_room, p_sender, 'sent', now());
    perform paipai_private.push_http(jsonb_build_object('friend_posted', jsonb_build_object(
      'room_id', p_room, 'room_name', room_name, 'sender_id', p_sender, 'target_user_id', m.user_id,
      'body', left(coalesce(who, '夥伴') || ' ' || p_what, 200))));
  end loop;
end;
$$;

-- ───────── 互動 ─────────

-- 貼文的作者（行動紀錄／心得）
create or replace function paipai_private.post_owner(p_kind text, p_id uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select case p_kind
    when 'record' then (select user_id from task_records where id = p_id)
    when 'journal' then (select user_id from journal_entries where id = p_id)
  end;
$$;

-- 有人對我的照片按表情：90 秒內同一則貼文的併成一則；同一個人對同一則只推一次
create or replace function public.post_like_push()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  owner uuid := paipai_private.post_owner(new.target_kind, new.target_id);
begin
  perform paipai_private.enqueue_push(owner, 'interact', 'reaction', new.room_id, new.user_id,
    jsonb_build_object('emoji', new.emoji, 'post_kind', new.target_kind, 'post_id', new.target_id),
    'like:' || new.user_id || ':' || new.target_id, 'react:' || new.target_id, interval '90 seconds', interval '2 days');
  return new;
exception when others then
  raise warning 'post_like_push: %', sqlerrm;
  return new;
end;
$$;
create trigger post_likes_push after insert on public.post_likes for each row execute function public.post_like_push();

-- 留言：作者收到「留言」；之前在這則留言過的人收到「回覆」
create or replace function public.post_comment_push()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  owner uuid := paipai_private.post_owner(new.target_kind, new.target_id);
  m record;
  extra jsonb := jsonb_build_object('preview', left(new.content, 80), 'post_kind', new.target_kind, 'post_id', new.target_id);
begin
  perform paipai_private.enqueue_push(owner, 'interact', 'comment', new.room_id, new.user_id, extra,
    'comment:' || new.id || ':' || owner, 'comment:' || new.target_id, interval '60 seconds', interval '2 days');
  for m in
    select distinct c.user_id from post_comments c
    where c.target_kind = new.target_kind and c.target_id = new.target_id and c.id <> new.id
      and c.user_id <> new.user_id and c.user_id is distinct from owner
  loop
    perform paipai_private.enqueue_push(m.user_id, 'interact', 'comment_reply', new.room_id, new.user_id, extra,
      'comment:' || new.id || ':' || m.user_id, 'reply:' || new.target_id, interval '60 seconds', interval '2 days');
  end loop;
  return new;
exception when others then
  raise warning 'post_comment_push: %', sqlerrm;
  return new;
end;
$$;
create trigger post_comments_push after insert on public.post_comments for each row execute function public.post_comment_push();

-- 為我加油（reactions：cheer／great／keep_going／heart）
create or replace function public.reaction_push()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform paipai_private.enqueue_push(new.target_user_id, 'interact', 'cheer', new.room_id, new.sender_id,
    jsonb_build_object('type', new.reaction_type),
    'cheer:' || new.id, 'cheer:' || new.room_id, interval '60 seconds', interval '2 days');
  return new;
exception when others then
  raise warning 'reaction_push: %', sqlerrm;
  return new;
end;
$$;
create trigger reactions_push after insert on public.reactions for each row execute function public.reaction_push();

-- ───────── 朋友動態：有人加入我的旅程 ─────────
create or replace function public.member_joined_push()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  m record;
  room_name text;
begin
  select name into room_name from rooms where id = new.room_id and status = 'active';
  if room_name is null then return new; end if;
  for m in select rm.user_id from room_members rm where rm.room_id = new.room_id and rm.user_id <> new.user_id and rm.archived_at is null loop
    perform paipai_private.enqueue_push(m.user_id, 'friends', 'joined', new.room_id, new.user_id,
      jsonb_build_object('room_name', room_name),
      'joined:' || new.room_id || ':' || new.user_id || ':' || m.user_id, 'joined:' || new.room_id, interval '2 minutes', interval '1 day');
  end loop;
  return new;
exception when others then
  raise warning 'member_joined_push: %', sqlerrm;
  return new;
end;
$$;
create trigger room_members_joined_push after insert on public.room_members for each row execute function public.member_joined_push();

-- ───────── 旅程結束（房主結束、達標自動結束）→ 每個人寫最後感想 ─────────
create or replace function paipai_private.push_journey_ended(p_room uuid, p_by uuid default null, p_at timestamptz default now())
returns int language plpgsql security definer set search_path = public as $$
declare
  m record;
  r rooms%rowtype;
  n int := 0;
begin
  select * into r from rooms where id = p_room;
  if not found then return 0; end if;
  for m in
    select rm.user_id from room_members rm
    where rm.room_id = p_room and rm.archived_at is null
      and not exists (select 1 from journey_reflections j where j.room_id = p_room and j.user_id = rm.user_id)
  loop
    if paipai_private.enqueue_push(m.user_id, 'journey', 'journey_ended', p_room, p_by,
         jsonb_build_object('room_name', r.name), 'ended:' || p_room || ':' || m.user_id, null,
         interval '0', interval '3 days', p_at) is not null then
      n := n + 1;
    end if;
  end loop;
  return n;
end;
$$;

create or replace function public.room_ended_push()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.status = 'active' and new.status = 'ended' then
    perform paipai_private.push_journey_ended(new.id, auth.uid());
  end if;
  return new;
exception when others then
  raise warning 'room_ended_push: %', sqlerrm;
  return new;
end;
$$;
create trigger rooms_ended_push after update of status on public.rooms for each row execute function public.room_ended_push();

-- ───────── 排程：提醒與連續、旅程時間、回顧 ─────────

-- 某人在某房間、從 p_day 往回連續有紀錄的天數（休息日不加也不斷）
create or replace function paipai_private.record_streak(p_user uuid, p_room uuid, p_day date)
returns int language plpgsql stable security definer set search_path = public as $$
declare
  rest date[] := coalesce((select rest_dates from room_members where room_id = p_room and user_id = p_user), '{}');
  d date := p_day;
  n int := 0;
  i int := 0;
begin
  while i < 400 loop
    if exists (select 1 from task_records where room_id = p_room and user_id = p_user and record_date = d) then
      n := n + 1;
    elsif not (d = any (rest)) then
      exit;
    end if;
    d := d - 1;
    i := i + 1;
  end loop;
  return n;
end;
$$;

-- 每 15 分鐘：看每個有推播裝置的人「當地時間」到了哪個時間窗（時間窗兩小時寬、dedupe_key 保證每件事只送一次）
create or replace function paipai_private.run_lifecycle_pushes(p_at timestamptz default now())
returns int language plpgsql security definer set search_path = public as $$
declare
  u record;
  tz text;
  lnow timestamp;
  ld date;
  lt time;
  last_post timestamptz;
  idle int;
  age int;
  fr record;
  sk record;
  rm record;
  n int := 0;
  stats record;
begin
  for u in
    select p.id, p.created_at from profiles p
    where exists (select 1 from native_push_tokens t where t.user_id = p.id)
       or exists (select 1 from push_subscriptions s where s.user_id = p.id)
  loop
    tz := paipai_private.push_tz(u.id);
    lnow := p_at at time zone tz;
    ld := lnow::date;
    lt := lnow::time;
    select greatest(
      (select max(created_at) from task_records where user_id = u.id),
      (select max(created_at) from journal_entries where user_id = u.id)) into last_post;

    -- 1. 註冊後還沒拍第一張：第 1、3 天晚上 7 點
    if last_post is null then
      age := ld - (u.created_at at time zone tz)::date;
      if age in (1, 3) and lt >= '19:00' and lt < '21:00' then
        if paipai_private.enqueue_push(u.id, 'streak', 'never_posted', null, null,
             jsonb_build_object('day', age, 'has_room', exists (select 1 from room_members where user_id = u.id)),
             'never:' || age || ':' || u.id, null, interval '0', interval '6 hours', p_at) is not null then n := n + 1; end if;
      end if;
    else
      -- 2. 好幾天沒來：第 3、7、14 天傍晚（有朋友最近有拍就提一下）
      idle := ld - (last_post at time zone tz)::date;
      if idle in (3, 7, 14) and lt >= '18:30' and lt < '20:30' then
        select pf.display_name as friend, r.name as room_name, r.id as room_id into fr
        from task_records t
        join tasks k on k.id = t.task_id and not coalesce(k.is_private, false)
        join room_members me on me.room_id = t.room_id and me.user_id = u.id and me.archived_at is null
        join rooms r on r.id = t.room_id and r.status = 'active'
        join profiles pf on pf.id = t.user_id
        where t.user_id <> u.id and t.created_at > p_at - interval '3 days'
          and not paipai_private.push_blocked(u.id, t.user_id)
        order by t.created_at desc limit 1;
        if paipai_private.enqueue_push(u.id, 'streak', 'inactive', fr.room_id, null,
             jsonb_build_object('days', idle, 'friend_name', fr.friend, 'room_name', fr.room_name),
             'inactive:' || idle || ':' || u.id || ':' || (last_post at time zone tz)::date, null, interval '0', interval '16 hours', p_at) is not null then n := n + 1; end if;
      end if;
    end if;

    -- 3. 連續快斷了：昨天有紀錄、今天還沒有（晚上 8 點；今天的每日提醒已經響過就不再提醒）
    if lt >= '20:00' and lt < '21:30' then
      select x.room_id, x.room_name, x.days into sk from (
        select m.room_id, r.name as room_name, paipai_private.record_streak(u.id, m.room_id, ld - 1) as days
        from room_members m join rooms r on r.id = m.room_id and r.status = 'active'
        where m.user_id = u.id and m.archived_at is null
          and not (ld = any (m.rest_dates))
          and m.reminded_on is distinct from ld
          and (r.end_date is null or r.end_date >= ld)
          and exists (select 1 from task_records t where t.room_id = m.room_id and t.user_id = u.id and t.record_date = ld - 1)
          and not exists (select 1 from task_records t where t.room_id = m.room_id and t.user_id = u.id and t.record_date = ld)
      ) x where x.days >= 2 order by x.days desc limit 1;
      if sk.room_id is not null then
        if paipai_private.enqueue_push(u.id, 'streak', 'streak_risk', sk.room_id, null,
             jsonb_build_object('days', sk.days, 'room_name', sk.room_name),
             'streak:' || u.id || ':' || ld, null, interval '0', ((ld + 1)::timestamp at time zone tz) - p_at, p_at) is not null then n := n + 1; end if;
      end if;
    end if;

    -- 4. 旅程快結束了（剩 2 天）、照日期結束了（結束日過了）：早上 10 點
    if lt >= '10:00' and lt < '12:00' then
      for rm in
        select r.id, r.name, r.end_date from room_members m join rooms r on r.id = m.room_id
        where m.user_id = u.id and m.archived_at is null and r.end_date is not null
          and ((r.status = 'active' and r.end_date = ld + 2) or (r.end_date between ld - 2 and ld - 1))
      loop
        if rm.end_date = ld + 2 then
          if paipai_private.enqueue_push(u.id, 'journey', 'ending_soon', rm.id, null,
               jsonb_build_object('room_name', rm.name, 'days', 2),
               'ending:' || rm.id || ':' || u.id, null, interval '0', interval '1 day', p_at) is not null then n := n + 1; end if;
        elsif not exists (select 1 from journey_reflections j where j.room_id = rm.id and j.user_id = u.id) then
          if paipai_private.enqueue_push(u.id, 'journey', 'journey_ended', rm.id, null,
               jsonb_build_object('room_name', rm.name),
               'ended:' || rm.id || ':' || u.id, null, interval '0', interval '3 days', p_at) is not null then n := n + 1; end if;
        end if;
      end loop;
    end if;

    -- 5. 每週回顧：週日晚上 7 點（這週有紀錄才送）
    if extract(dow from ld) = 0 and lt >= '19:00' and lt < '21:00' then
      select count(*) as check_ins,
             coalesce(sum(t.value) filter (where k.tracking_type = 'time'), 0) as minutes,
             count(distinct t.record_date) as days
        into stats
      from task_records t join tasks k on k.id = t.task_id
      where t.user_id = u.id and t.record_date between ld - 6 and ld;
      if stats.check_ins > 0 then
        if paipai_private.enqueue_push(u.id, 'recap', 'weekly_recap', null, null,
             jsonb_build_object('check_ins', stats.check_ins, 'minutes', round(stats.minutes), 'days', stats.days, 'week_start', ld - 6),
             'recap:w:' || u.id || ':' || (ld - 6), null, interval '0', interval '1 day', p_at) is not null then n := n + 1; end if;
      end if;
    end if;

    -- 6. 每月回顧：1 號早上 10 點（上個月有紀錄才送）
    if extract(day from ld) = 1 and lt >= '10:00' and lt < '12:00' then
      select count(*) as check_ins,
             coalesce(sum(t.value) filter (where k.tracking_type = 'time'), 0) as minutes,
             count(distinct t.record_date) as days
        into stats
      from task_records t join tasks k on k.id = t.task_id
      where t.user_id = u.id and t.record_date between (ld - interval '1 month')::date and ld - 1;
      if stats.check_ins > 0 then
        if paipai_private.enqueue_push(u.id, 'recap', 'monthly_recap', null, null,
             jsonb_build_object('check_ins', stats.check_ins, 'minutes', round(stats.minutes), 'days', stats.days, 'month', to_char(ld - 1, 'YYYY-MM')),
             'recap:m:' || u.id || ':' || to_char(ld - 1, 'YYYY-MM'), null, interval '0', interval '2 days', p_at) is not null then n := n + 1; end if;
      end if;
    end if;
  end loop;
  return n;
end;
$$;

-- 需要 pg_cron（本機測試沒有就略過）；同名的排程會被覆蓋
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('paipai-push-tick', '* * * * *', 'select paipai_private.push_tick()');
    perform cron.schedule('paipai-lifecycle-pushes', '*/15 * * * *', 'select paipai_private.run_lifecycle_pushes()');
  end if;
end;
$$;
