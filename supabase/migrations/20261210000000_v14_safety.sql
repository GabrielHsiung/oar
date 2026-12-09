-- 拍拍 — v14（2026-12-10）：檢舉與封鎖（App Store／Google Play 的使用者產生內容規範都要求）
-- 只新增表、函式、trigger；create or replace 既有函式；不刪任何東西。
--
-- 規則：
--   檢舉 reports：自己送、只看得到自己送的（處理由後台 service role 做，status 給後台用）
--   封鎖 blocks：自己的清單，只有自己看得到、能新增／解除
--   被封鎖的人不能敲我；我封鎖的人我也不能敲（limit_nudges）
--   貼文／留言／限時動態的隱藏在前端做（雙向：hidden_user_ids()）——
--   不在 RLS 擋紀錄，因為房間的共同進度要算進每個人的紀錄，隱藏只影響「看得到的照片與文字」。

-- ───────── 封鎖 ─────────
create table public.blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index on public.blocks (blocked_id);
alter table public.blocks enable row level security;
create policy blocks_select on public.blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy blocks_insert on public.blocks for insert to authenticated with check (blocker_id = (select auth.uid()));
create policy blocks_delete on public.blocks for delete to authenticated using (blocker_id = (select auth.uid()));
create trigger blocks_created_at before insert on public.blocks for each row execute function public.force_created_at();

-- ───────── 檢舉 ─────────
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment', 'user', 'room')),
  target_id uuid not null,
  -- 被檢舉內容的作者（方便後台處理；對方刪帳號後保留檢舉紀錄）
  target_user_id uuid references public.profiles (id) on delete set null,
  room_id uuid references public.rooms (id) on delete set null,
  reason text not null check (reason in ('nudity', 'harassment', 'spam', 'violence', 'other')),
  note text not null default '' check (char_length(note) <= 500),
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);
create index on public.reports (status, created_at);
create index on public.reports (reporter_id);
alter table public.reports enable row level security;
create policy reports_select on public.reports for select to authenticated using (reporter_id = (select auth.uid()));
create policy reports_insert on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and status = 'open');
create trigger reports_created_at before insert on public.reports for each row execute function public.force_created_at();

-- 雙向：我封鎖的人＋封鎖我的人（不分開回傳，前端只拿來隱藏內容，看不出是誰封鎖誰）
create or replace function public.hidden_user_ids()
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct x.id), '{}') from (
    select blocked_id as id from blocks where blocker_id = auth.uid()
    union all
    select blocker_id from blocks where blocked_id = auth.uid()
  ) x;
$$;
grant execute on function public.hidden_user_ids() to authenticated;

-- 看得到的人：原本的規則＋我封鎖的人（「已封鎖的人」清單要顯示名字，即使已經沒有共同房間）
create or replace function public.visible_profile_ids()
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct x.id), '{}') from (
    select auth.uid() as id
    union all
    select b.user_id from room_members a join room_members b on a.room_id = b.room_id where a.user_id = auth.uid()
    union all
    select j.user_id from join_requests j join room_members a on a.room_id = j.room_id and a.user_id = auth.uid() and a.role = 'admin'
    union all
    select k.blocked_id from blocks k where k.blocker_id = auth.uid()
  ) x where x.id is not null;
$$;

-- 敲一下：v10 的規則＋封鎖（任一方封鎖就不能敲；被封鎖的人看到的是「不接受敲一下」，不會知道被封鎖）
create or replace function public.limit_nudges()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  gap int;
begin
  -- 系統通知（sender 為 null）不受限制
  if new.kind <> 'nudge' or new.sender_id is null then return new; end if;
  if exists (select 1 from blocks where blocker_id = new.sender_id and blocked_id = new.target_user_id) then
    raise exception '你封鎖了對方，解除封鎖後才能敲他。';
  end if;
  if exists (select 1 from blocks where blocker_id = new.target_user_id and blocked_id = new.sender_id) then
    raise exception '對方目前不接受敲一下。';
  end if;
  select nudge_gap_seconds into gap from profiles where id = new.target_user_id;
  if coalesce(gap, 0) = -1 then
    raise exception '對方目前不接受敲一下。';
  end if;
  if coalesce(gap, 0) > 0 and exists (
    select 1 from notifications
    where kind = 'nudge' and sender_id = new.sender_id and target_user_id = new.target_user_id
      and created_at > now() - make_interval(secs => gap)
  ) then
    raise exception '對方設定每 % 只能被同一個人敲一次，等一下再敲吧。',
      case when gap >= 3600 then (gap / 3600) || ' 小時' when gap >= 60 then (gap / 60) || ' 分鐘' else gap || ' 秒' end;
  end if;
  return new;
end;
$$;
