-- 同航 OAR — v4：個人資料、累計型輸入、聊天 @提及、頭像照片（2026-12-02 下午）

-- 個人資料
alter table public.profiles
  add column avatar_photo text check (avatar_photo is null or char_length(avatar_photo) <= 300),
  add column bio text not null default '' check (char_length(bio) <= 80);

-- 數量型輸入方式：amount（這次做了多少）／cumulative（做到第幾）
alter table public.tasks add column input_mode text not null default 'amount' check (input_mode in ('amount', 'cumulative'));
grant update (input_mode) on public.tasks to authenticated;

-- 聊天：@提及的人一定收到通知（就算關掉聊天通知）
create or replace function public.notify_from_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare who text;
begin
  select display_name into who from profiles where id = new.user_id;
  insert into notifications (room_id, sender_id, target_user_id, kind, body)
    select new.room_id, new.user_id, m.user_id, 'chat',
      left(
        case when position('@' || p.display_name in new.content) > 0
          then coalesce(who, '夥伴') || ' 在聊天提到你：' || new.content
          else coalesce(who, '夥伴') || '：' || case when char_length(new.content) > 0 then new.content else '傳了一張照片' end
        end, 200)
    from room_members m
    join profiles p on p.id = m.user_id
    where m.room_id = new.room_id and m.user_id <> new.user_id
      and (coalesce((m.notify_prefs ->> 'chat')::boolean, true) or position('@' || p.display_name in new.content) > 0);
  return new;
end;
$$;

-- 頭像照片：photos bucket 的 avatars/{user_id}/…；登入者都看得到，只能上傳自己的
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    execute $p$alter policy photos_select on storage.objects
      using (bucket_id = 'photos' and case when (storage.foldername(name))[1] = 'avatars' then true
        else public.is_room_member(((storage.foldername(name))[1])::uuid) end)$p$;
    execute $p$alter policy photos_insert on storage.objects
      with check (bucket_id = 'photos' and (storage.foldername(name))[2] = auth.uid()::text
        and case when (storage.foldername(name))[1] = 'avatars' then true
          else public.is_room_member(((storage.foldername(name))[1])::uuid) end)$p$;
  end if;
end;
$$;
