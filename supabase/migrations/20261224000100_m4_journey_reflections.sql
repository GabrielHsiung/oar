-- 拍拍 — M4（2026-12-24）：旅程結束的「最後感想」
-- 只新增表、函式、trigger、policy。
--
-- 每個人在每段旅程最多一則（之後可以再改）：文字（最多 2000 字）＋選填一張照片（sb:<房間>/<自己>/…）＋選填心情 emoji。
-- 讀：同房間的成員（作者也還要在房間裡：退出／刪帳號之後就看不到）；寫：只能寫自己的，一律走 save_journey_reflection。
-- 沒有外鍵：和 friend_post_pushes 一樣，避免刪房間／刪帳號時被這張表卡住；看不看得到由 policy 決定。

create table if not exists public.journey_reflections (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null,
  user_id uuid not null,
  content text not null default '' check (char_length(content) <= 2000),
  photo text check (photo is null or char_length(photo) <= 300),
  mood text check (mood is null or char_length(mood) between 1 and 16),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (room_id, user_id)
);
create index if not exists journey_reflections_room_idx on public.journey_reflections (room_id);
alter table public.journey_reflections enable row level security;

create policy reflections_select on public.journey_reflections for select to authenticated
  using (
    room_id = any ((select public.my_room_ids())::uuid[])
    and exists (select 1 from public.room_members m where m.room_id = journey_reflections.room_id and m.user_id = journey_reflections.user_id)
  );

create or replace function public.save_journey_reflection(p_room uuid, p_content text, p_photo text default null, p_mood text default null)
returns public.journey_reflections language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  body text := btrim(coalesce(p_content, ''));
  pic text := nullif(btrim(coalesce(p_photo, '')), '');
  r journey_reflections;
begin
  if me is null then raise exception '請先登入'; end if;
  if not exists (select 1 from room_members where room_id = p_room and user_id = me) then raise exception '找不到這段旅程。'; end if;
  if char_length(body) > 2000 then raise exception '感想最多 2000 字。'; end if;
  if char_length(body) = 0 and pic is null then raise exception '寫一句話或放一張照片吧。'; end if;
  -- 照片只能是自己在這個房間上傳的
  if pic is not null and pic not like 'sb:' || p_room::text || '/' || me::text || '/%' then raise exception '照片不對。'; end if;
  insert into journey_reflections (room_id, user_id, content, photo, mood)
    values (p_room, me, body, pic, nullif(left(btrim(coalesce(p_mood, '')), 16), ''))
  on conflict (room_id, user_id) do update
    set content = excluded.content, photo = excluded.photo, mood = excluded.mood, updated_at = now()
  returning * into r;
  return r;
end;
$$;
grant execute on function public.save_journey_reflection(uuid, text, text, text) to authenticated;

-- 寫好最後感想 → 告訴同房間的人（旅程分類；同一房間 10 分鐘內的併成一則）
create or replace function public.reflection_shared_push()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  m record;
  room_name text;
begin
  select name into room_name from rooms where id = new.room_id;
  for m in select rm.user_id from room_members rm where rm.room_id = new.room_id and rm.user_id <> new.user_id and rm.archived_at is null loop
    perform paipai_private.enqueue_push(m.user_id, 'journey', 'reflection_shared', new.room_id, new.user_id,
      jsonb_build_object('room_name', room_name),
      'reflect:' || new.room_id || ':' || new.user_id || ':' || m.user_id, 'reflect:' || new.room_id, interval '10 minutes', interval '3 days');
  end loop;
  return new;
exception when others then
  raise warning 'reflection_shared_push: %', sqlerrm;
  return new;
end;
$$;
create trigger journey_reflections_push after insert on public.journey_reflections
  for each row execute function public.reflection_shared_push();
