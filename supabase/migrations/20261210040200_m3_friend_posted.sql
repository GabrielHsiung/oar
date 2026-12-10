-- 拍拍 — M3：「朋友剛拍了」推播
-- 只新增表、函式、trigger；不刪任何東西。
--
-- 同一個房間的人發了有照片的貼文（行動紀錄有照片／出發照，或分享到房間的心得有照片）
-- → 直接呼叫 Edge Function send-push（body = { friend_posted: {...} }），不寫進 notifications
--   （照片本身已經在動態裡，不需要進 App 內的通知列表）。
-- 規則：
--   - 同一個人在同一個房間，對同一個收件人 30 分鐘內最多一則（記在 friend_post_pushes）
--   - 收件人在那個房間的 notify_prefs.posted = false 就不送（預設開）
--   - 任一方封鎖對方就不送
--   - 私人任務的紀錄不送
--   - 收件人沒有任何推播裝置就不送

create table public.friend_post_pushes (
  id bigint generated always as identity primary key,
  room_id uuid not null,
  sender_id uuid not null,
  target_user_id uuid not null,
  created_at timestamptz not null default now()
);
create index on public.friend_post_pushes (sender_id, room_id, target_user_id, created_at desc);
alter table public.friend_post_pushes enable row level security; -- 沒有 policy＝App 讀寫不到，只給 trigger 用

create or replace function public.notify_friend_posted(p_room uuid, p_sender uuid, p_what text)
returns void language plpgsql security definer set search_path = public as $$
declare
  who text;
  room_name text;
  fn_url text;
  secret text;
  m record;
begin
  -- 只給 trigger 用：一般使用者直接呼叫就擋掉（不然可以假冒別人發通知）
  if current_user in ('authenticated', 'anon') then raise exception '不能直接呼叫'; end if;
  select name into room_name from rooms where id = p_room and status = 'active';
  if room_name is null then return; end if;
  select value into fn_url from app_config where key = 'push_function_url';
  select value into secret from app_config where key = 'push_secret';
  select display_name into who from profiles where id = p_sender;
  for m in
    select rm.user_id from room_members rm
    where rm.room_id = p_room
      and rm.user_id <> p_sender
      and coalesce((rm.notify_prefs ->> 'posted')::boolean, true)
      and not exists (
        select 1 from blocks b
        where (b.blocker_id = rm.user_id and b.blocked_id = p_sender) or (b.blocker_id = p_sender and b.blocked_id = rm.user_id)
      )
      and not exists (
        select 1 from friend_post_pushes f
        where f.sender_id = p_sender and f.room_id = p_room and f.target_user_id = rm.user_id
          and f.created_at > now() - interval '30 minutes'
      )
      and public.has_push_target(rm.user_id)
  loop
    insert into friend_post_pushes (room_id, sender_id, target_user_id) values (p_room, p_sender, m.user_id);
    if fn_url is not null and secret is not null and exists (select 1 from pg_extension where extname = 'pg_net') then
      execute 'select net.http_post(url := $1, body := $2, headers := $3)'
        using fn_url,
          jsonb_build_object('friend_posted', jsonb_build_object(
            'room_id', p_room, 'room_name', room_name, 'sender_id', p_sender, 'target_user_id', m.user_id,
            'body', left(coalesce(who, '夥伴') || ' ' || p_what, 200))),
          jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', secret);
    end if;
  end loop;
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
