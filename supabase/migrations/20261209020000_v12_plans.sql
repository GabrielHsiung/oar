-- 拍拍 — v12（2026-12-09）：免費版／拍拍 Plus 的權限基礎（先做好限制與欄位，付款之後再接）
-- 只新增欄位、函式、trigger；不刪任何東西。
--
-- 規則（跟 src/lib/plans.ts 同步）：
--   免費：同時參加 5 個進行中的旅程、房間人數上限 8、只能用一般房間主題
--   Plus：同時參加 50 個、房間人數上限 50、可用特別房間主題

alter table public.profiles
  add column plan text not null default 'free' check (plan in ('free', 'plus')),
  add column plan_until timestamptz;

-- 特別房間主題（null＝一般）；值由前端主題清單決定，Plus 才能用
alter table public.rooms add column theme text check (theme is null or char_length(theme) between 1 and 40);
grant update (theme) on public.rooms to authenticated;

-- 使用者不能自己改方案（只有後台／付款回呼用 service role 改）
create or replace function public.guard_profile_plan()
returns trigger language plpgsql as $$
begin
  if (new.plan is distinct from old.plan or new.plan_until is distinct from old.plan_until)
     and current_user in ('authenticated', 'anon') then
    raise exception '方案不能自己修改。';
  end if;
  return new;
end;
$$;
create trigger profiles_guard_plan before update on public.profiles for each row execute function public.guard_profile_plan();

create or replace function public.effective_plan(p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((
    select case when plan = 'plus' and (plan_until is null or plan_until > now()) then 'plus' else 'free' end
    from profiles where id = p_user
  ), 'free');
$$;
grant execute on function public.effective_plan(uuid) to authenticated;

create or replace function public.plan_limit(p_user uuid, p_key text)
returns int language sql stable security definer set search_path = public as $$
  select case p_key
    when 'max_active_rooms' then case when public.effective_plan(p_user) = 'plus' then 50 else 5 end
    when 'max_members' then case when public.effective_plan(p_user) = 'plus' then 50 else 8 end
    else 0 end;
$$;
grant execute on function public.plan_limit(uuid, text) to authenticated;

-- 加入房間（建立、邀請碼、核可都會走到這裡）：檢查同時進行中的旅程數
create or replace function public.limit_active_rooms()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  n int;
  cap int := public.plan_limit(new.user_id, 'max_active_rooms');
begin
  select count(*) into n from room_members m join rooms r on r.id = m.room_id
    where m.user_id = new.user_id and r.status = 'active' and m.room_id <> new.room_id;
  if n >= cap then
    raise exception '免費版最多同時參加 % 個進行中的旅程。先結束或退出一個，或升級拍拍 Plus。', cap;
  end if;
  return new;
end;
$$;
create trigger room_members_limit_active before insert on public.room_members for each row execute function public.limit_active_rooms();

-- 房間人數上限與特別主題：依房主（建立者）的方案
create or replace function public.limit_room_plan()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  cap int := public.plan_limit(new.created_by, 'max_members');
begin
  if new.member_limit > cap and (tg_op = 'INSERT' or new.member_limit is distinct from old.member_limit) then
    raise exception '免費版房間最多 % 人，升級拍拍 Plus 可以到 50 人。', cap;
  end if;
  if new.theme is not null and (tg_op = 'INSERT' or new.theme is distinct from old.theme)
     and public.effective_plan(new.created_by) <> 'plus' then
    raise exception '特別房間主題是拍拍 Plus 的功能。';
  end if;
  return new;
end;
$$;
create trigger rooms_limit_plan before insert or update on public.rooms for each row execute function public.limit_room_plan();
