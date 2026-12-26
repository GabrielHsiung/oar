-- M5 房主管理：移出並封鎖成員、隱藏照片／留言／訊息、檢舉通知房主、多人檢舉自動隱藏
-- （只新增欄位、表格、函式；不移除任何東西）

-- 1. 隱藏欄位
alter table public.task_records add column if not exists hidden_at timestamptz, add column if not exists hidden_by uuid;
alter table public.journal_entries add column if not exists hidden_at timestamptz, add column if not exists hidden_by uuid;
alter table public.post_comments add column if not exists hidden_at timestamptz, add column if not exists hidden_by uuid;
alter table public.messages add column if not exists hidden_at timestamptz, add column if not exists hidden_by uuid;

-- 2. 房間黑名單（被移出且封鎖的人不能再加入）
create table if not exists public.room_bans (
  room_id uuid not null,
  user_id uuid not null,
  banned_by uuid,
  created_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
alter table public.room_bans enable row level security;
create policy room_bans_select on public.room_bans for select using (is_room_admin(room_id));

create or replace function public.ban_member(p_room uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_room_admin(p_room) then raise exception '只有房主可以移出成員。'; end if;
  if p_user = auth.uid() then raise exception '不能封鎖自己。'; end if;
  if exists (select 1 from room_members where room_id = p_room and user_id = p_user and role = 'admin') then
    raise exception '不能移出房主。';
  end if;
  insert into room_bans (room_id, user_id, banned_by) values (p_room, p_user, auth.uid())
  on conflict (room_id, user_id) do nothing;
  update join_requests set status = 'rejected', decided_at = now(), decided_by = auth.uid()
    where room_id = p_room and user_id = p_user and status = 'pending';
end;
$$;

create or replace function public.unban_member(p_room uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_room_admin(p_room) then raise exception '只有房主可以解除。'; end if;
  update room_bans set banned_by = null, created_at = 'epoch' where room_id = p_room and user_id = p_user;
end;
$$;

create or replace function public.is_banned(p_room uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from room_bans where room_id = p_room and user_id = p_user and created_at > 'epoch');
$$;

-- 3. 隱藏／取消隱藏
create or replace function public.mod_hide(p_kind text, p_id uuid, p_hidden boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
  at_ timestamptz := case when p_hidden then now() else null end;
  by_ uuid := case when p_hidden then auth.uid() else null end;
begin
  if p_kind = 'record' then select room_id into rid from task_records where id = p_id;
  elsif p_kind = 'journal' then select room_id into rid from journal_entries where id = p_id;
  elsif p_kind = 'comment' then select room_id into rid from post_comments where id = p_id;
  elsif p_kind = 'message' then select room_id into rid from messages where id = p_id;
  else raise exception '不支援的內容。';
  end if;
  if rid is null then raise exception '找不到這則內容。'; end if;
  if not is_room_admin(rid) then raise exception '只有房主可以隱藏內容。'; end if;
  if p_kind = 'record' then update task_records set hidden_at = at_, hidden_by = by_ where id = p_id;
  elsif p_kind = 'journal' then update journal_entries set hidden_at = at_, hidden_by = by_ where id = p_id;
  elsif p_kind = 'comment' then update post_comments set hidden_at = at_, hidden_by = by_ where id = p_id;
  else update messages set hidden_at = at_, hidden_by = by_ where id = p_id;
  end if;
end;
$$;

-- 4. 被封鎖的人不能用邀請碼或申請加入
create or replace function public.join_room(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  r rooms%rowtype;
  n int;
begin
  if me is null then raise exception '請先登入'; end if;
  select * into r from rooms where invite_code = upper(trim(p_code));
  if not found then raise exception '找不到這個邀請碼，請再確認一次。'; end if;
  if exists (select 1 from room_members where room_id = r.id and user_id = me) then return r.id; end if;
  if is_banned(r.id, me) then raise exception '你沒有辦法加入這個房間。'; end if;
  if r.status = 'ended' then raise exception '這段旅程已經結束了。'; end if;
  select count(*) into n from room_members where room_id = r.id;
  if n >= r.member_limit then raise exception '這個房間已經滿員了。'; end if;
  insert into room_members (room_id, user_id, role) values (r.id, me, 'member');
  insert into activity_logs (room_id, user_id, activity_type) values (r.id, me, 'joined');
  return r.id;
end;
$$;

create or replace function public.request_join(p_room uuid, p_message text default ''::text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  r rooms;
  rid uuid;
  who text;
begin
  if me is null then raise exception '請先登入'; end if;
  select * into r from rooms where id = p_room;
  if not found or r.visibility <> 'public' then raise exception '找不到這個公開房間。'; end if;
  if is_banned(p_room, me) then raise exception '你沒有辦法加入這個房間。'; end if;
  if r.status <> 'active' then raise exception '這段旅程已經結束了。'; end if;
  if exists (select 1 from room_members where room_id = p_room and user_id = me) then raise exception '你已經在這個房間裡了。'; end if;
  if (select count(*) from room_members where room_id = p_room) >= r.member_limit then raise exception '這個房間已經滿員了。'; end if;
  insert into join_requests (room_id, user_id, message)
    values (p_room, me, left(coalesce(p_message, ''), 300))
  on conflict (room_id, user_id) do update
    set status = 'pending', message = excluded.message, created_at = now(), decided_at = null, decided_by = null
  returning id into rid;
  select display_name into who from profiles where id = me;
  insert into notifications (room_id, sender_id, target_user_id, kind, topic, body)
    select p_room, null, m.user_id, 'nudge', 'join_request',
      left(coalesce(who, '有人') || ' 想加入「' || r.name || '」' || case when coalesce(p_message, '') <> '' then '：' || p_message else '' end, 200)
    from room_members m where m.room_id = p_room and m.role = 'admin';
  return rid;
end;
$$;

-- 5. 檢舉：通知房主；同一則內容被 3 個不同的人檢舉就自動隱藏
create or replace function public.on_report_created()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  n int;
  rname text;
begin
  if new.room_id is null then return new; end if;
  select name into rname from rooms where id = new.room_id;
  -- 推播給房主（文字見 send-push/copy.ts 的 report；沒送出前同一間房的檢舉會合併成一則）
  begin
    perform paipai_private.enqueue_push(m.user_id, 'interact', 'report', new.room_id, null,
        jsonb_build_object('room_name', rname, 'body', '🚩 有內容被檢舉了，去看看要不要隱藏或移出成員。'), null, 'report:' || new.room_id)
      from room_members m
      where m.room_id = new.room_id and m.role = 'admin' and m.user_id <> new.reporter_id;
  exception when others then
    null; -- 推播失敗不影響檢舉本身
  end;
  if new.target_type in ('post', 'comment') then
    select count(distinct reporter_id) into n from reports where target_id = new.target_id and target_type = new.target_type;
    if n >= 3 then
      if new.target_type = 'comment' then
        update post_comments set hidden_at = coalesce(hidden_at, now()) where id = new.target_id;
      else
        update task_records set hidden_at = coalesce(hidden_at, now()) where id = new.target_id;
        update journal_entries set hidden_at = coalesce(hidden_at, now()) where id = new.target_id;
      end if;
    end if;
  end if;
  return new;
end;
$$;

create or replace trigger reports_after_insert after insert on public.reports
  for each row execute function public.on_report_created();

grant execute on function public.ban_member(uuid, uuid) to authenticated;
grant execute on function public.unban_member(uuid, uuid) to authenticated;
grant execute on function public.mod_hide(text, uuid, boolean) to authenticated;
