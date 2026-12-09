-- 拍拍 — v14：個人時區、我的相框（拍拍 Plus）
-- 只新增欄位、函式、trigger；不刪任何東西。

-- 時區（IANA，例如 Asia/Taipei）；null＝跟著裝置自動
alter table public.profiles add column timezone text check (timezone is null or char_length(timezone) between 1 and 64);

-- 我的相框：所有人看到我的照片都會套上（null＝不用）；id 清單以前端 src/components/frames/frames.ts 為準
alter table public.profiles add column frame text check (frame is null or char_length(frame) between 1 and 40);

-- 時區要是 PostgreSQL 認得的；相框只有 Plus 能設（拿掉一律可以）
-- 不用 security definer：current_user 才會是呼叫的人（後台 service role 不受限）
create or replace function public.guard_profile_prefs()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.timezone is not null and new.timezone is distinct from old.timezone then
    begin
      perform now() at time zone new.timezone;
    exception when others then
      raise exception '不認得這個時區：%', new.timezone;
    end;
  end if;
  if new.frame is not null and new.frame is distinct from old.frame
     and current_user in ('authenticated', 'anon')
     and public.effective_plan(new.id) <> 'plus' then
    raise exception '我的相框是拍拍 Plus 的功能。';
  end if;
  return new;
end;
$$;
create trigger profiles_guard_prefs before update on public.profiles for each row execute function public.guard_profile_prefs();

-- 新加入房間（建房、邀請碼、核可）時，每日提醒的時區預設用我設定的時區（沒設定就維持欄位預設）
create or replace function public.member_default_tz()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  tz text;
begin
  if new.reminder_tz = 'Asia/Taipei' then
    select timezone into tz from profiles where id = new.user_id;
    if tz is not null then new.reminder_tz := tz; end if;
  end if;
  return new;
end;
$$;
create trigger room_members_default_tz before insert on public.room_members for each row execute function public.member_default_tz();
