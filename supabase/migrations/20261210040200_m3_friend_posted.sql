-- 拍拍 — M3：「朋友剛拍了」推播
-- 只新增函式、trigger、索引；不刪任何東西。
--
-- 同一個房間的人發了有照片的貼文（行動紀錄有照片／出發照，或分享到房間的心得有照片）
-- → 通知房間其他成員（kind 'posted'、topic 'friend_posted'），由 push_notification() 送推播。
-- 規則：
--   - 同一個人在同一個房間，對同一個收件人 30 分鐘內最多一則（連拍、計時出發＋抵達不會一直響）
--   - 收件人在那個房間的 notify_prefs.posted = false 就不送（預設開）
--   - 任一方封鎖對方就不送
--   - 私人任務的紀錄不送（別人本來就看不到）
--   - 收件人沒有任何推播裝置就不建（這種通知只用來推播，App 內看不到，見 m3_push_fanout）
--   - 順手清掉這個人一天以前的 friend_posted（只是推播用的紀錄）

create index if not exists notifications_friend_posted_idx on public.notifications (sender_id, room_id, target_user_id, created_at desc)
  where topic = 'friend_posted';

create or replace function public.notify_friend_posted(p_room uuid, p_sender uuid, p_what text)
returns void language plpgsql security definer set search_path = public as $$
declare
  who text;
begin
  -- 只給 trigger 用：一般使用者直接呼叫就擋掉（不然可以假冒別人發通知）
  if current_user in ('authenticated', 'anon') then raise exception '不能直接呼叫'; end if;
  if not exists (select 1 from rooms where id = p_room and status = 'active') then return; end if;
  select display_name into who from profiles where id = p_sender;
  delete from notifications
    where topic = 'friend_posted' and sender_id = p_sender and created_at < now() - interval '1 day';
  insert into notifications (room_id, sender_id, target_user_id, kind, topic, body)
    select p_room, p_sender, m.user_id, 'posted', 'friend_posted',
      left(coalesce(who, '夥伴') || ' ' || p_what, 200)
    from room_members m
    where m.room_id = p_room
      and m.user_id <> p_sender
      and coalesce((m.notify_prefs ->> 'posted')::boolean, true)
      and not exists (
        select 1 from blocks b
        where (b.blocker_id = m.user_id and b.blocked_id = p_sender) or (b.blocker_id = p_sender and b.blocked_id = m.user_id)
      )
      and not exists (
        select 1 from notifications n
        where n.topic = 'friend_posted' and n.sender_id = p_sender and n.room_id = p_room and n.target_user_id = m.user_id
          and n.created_at > now() - interval '30 minutes'
      )
      and public.has_push_target(m.user_id);
end;
$$;

-- 行動紀錄：insert 時有照片（抵達照或出發照），或之後才補上照片
create or replace function public.records_friend_posted()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  k tasks%rowtype;
begin
  if coalesce(new.photo, new.start_photo) is null then return new; end if;
  if tg_op = 'UPDATE' and coalesce(old.photo, old.start_photo) is not null then return new; end if;
  select * into k from tasks where id = new.task_id;
  if found and k.is_private then return new; end if;
  perform public.notify_friend_posted(new.room_id, new.user_id,
    '剛拍了' || case when found then '「' || left(k.title, 40) || '」' else '一張照片' end || ' 📸');
  return new;
exception when others then
  -- 推播是附加功能：出錯也不能讓紀錄存不進去
  raise warning 'records_friend_posted: %', sqlerrm;
  return new;
end;
$$;
create trigger records_friend_posted after insert or update of photo on public.task_records
  for each row execute function public.records_friend_posted();

-- 心得：分享到房間、有照片（insert，或之後補照片／從私人改成分享）
create or replace function public.journal_friend_posted()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.photo is null or new.visibility <> 'room' then return new; end if;
  if tg_op = 'UPDATE' and old.photo is not null and old.visibility = 'room' then return new; end if;
  perform public.notify_friend_posted(new.room_id, new.user_id, '剛分享了一張照片 📸');
  return new;
exception when others then
  raise warning 'journal_friend_posted: %', sqlerrm;
  return new;
end;
$$;
create trigger journal_friend_posted after insert or update of photo, visibility on public.journal_entries
  for each row execute function public.journal_friend_posted();
