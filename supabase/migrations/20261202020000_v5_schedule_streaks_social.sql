-- 同航 OAR — v5（2026-12-02 晚）：任務排程、打勾型、每日清單、每日提醒、日誌照片、貼文愛心與留言
-- 全部是「新增」：不刪除、不改既有資料。

-- ───────── 任務排程與打勾型 ─────────
alter table public.tasks
  -- 空陣列＝每天；有值＝只有這些星期（0＝週日 … 6＝週六）
  add column schedule_days int[] not null default '{}',
  -- 一週 N 天（哪天都可以）；null＝不用
  add column times_per_week int check (times_per_week is null or times_per_week between 1 and 7),
  -- 打勾型：數量型且目標 1，畫面顯示成一個大勾勾
  add column simple_check boolean not null default false;
grant update (schedule_days, times_per_week, simple_check) on public.tasks to authenticated;

-- ───────── 每日清單（每天重置的子項目） ─────────
alter table public.checklist_items add column is_daily boolean not null default false;

create table public.checklist_checks (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  item_id uuid not null references public.checklist_items (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  check_date date not null,
  created_at timestamptz not null default now(),
  unique (item_id, user_id, check_date)
);
create index on public.checklist_checks (room_id, check_date);
alter table public.checklist_checks enable row level security;
create policy checks_select on public.checklist_checks for select to authenticated using (public.is_room_member(room_id));
create policy checks_insert on public.checklist_checks for insert to authenticated
  with check (user_id = auth.uid() and public.is_room_member(room_id) and public.is_room_active(room_id)
    and exists (select 1 from public.checklist_items c where c.id = item_id and c.room_id = checklist_checks.room_id and c.is_daily));
create policy checks_delete on public.checklist_checks for delete to authenticated using (user_id = auth.uid());

-- ───────── 每日提醒 ─────────
alter table public.room_members
  add column reminder_time time,
  add column reminder_tz text not null default 'Asia/Taipei' check (char_length(reminder_tz) <= 64),
  add column reminded_on date;
grant update (reminder_time, reminder_tz) on public.room_members to authenticated;

-- 每 5 分鐘：提醒時間到、今天還沒有任何紀錄的人 → 寄一則「敲一下」（系統寄出，sender 為 null）
create or replace function public.send_daily_reminders()
returns int language plpgsql security definer set search_path = public as $$
declare
  m record;
  n int := 0;
  local_now timestamp;
  local_day date;
begin
  for m in
    select rm.*, r.name as room_name
    from room_members rm join rooms r on r.id = rm.room_id
    where rm.reminder_time is not null and r.status = 'active'
  loop
    local_now := now() at time zone m.reminder_tz;
    local_day := local_now::date;
    continue when m.reminded_on = local_day;
    continue when local_now::time < m.reminder_time or local_now::time > m.reminder_time + interval '30 minutes';
    continue when local_day = any (m.rest_dates);
    continue when exists (select 1 from task_records t where t.room_id = m.room_id and t.user_id = m.user_id and t.record_date = local_day);
    update room_members set reminded_on = local_day where id = m.id;
    insert into notifications (room_id, sender_id, target_user_id, kind, body)
      values (m.room_id, null, m.user_id, 'nudge', '提醒：今天在「' || m.room_name || '」還沒出發，一起前進吧！');
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- ───────── 日誌：照片、連結任務（私人備註會存成私人心得） ─────────
alter table public.journal_entries
  add column photo text check (photo is null or char_length(photo) <= 300),
  add column task_id uuid references public.tasks (id) on delete set null;
grant update (photo) on public.journal_entries to authenticated;

-- ───────── 貼文愛心與留言（日誌的心得與行動紀錄） ─────────
create table public.post_likes (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  target_kind text not null check (target_kind in ('journal', 'record')),
  target_id uuid not null,
  created_at timestamptz not null default now(),
  unique (user_id, target_kind, target_id)
);
create index on public.post_likes (room_id);
alter table public.post_likes enable row level security;
create policy likes_select on public.post_likes for select to authenticated using (public.is_room_member(room_id));
create policy likes_insert on public.post_likes for insert to authenticated with check (user_id = auth.uid() and public.is_room_member(room_id));
create policy likes_delete on public.post_likes for delete to authenticated using (user_id = auth.uid());

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  target_kind text not null check (target_kind in ('journal', 'record')),
  target_id uuid not null,
  content text not null check (char_length(content) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index on public.post_comments (room_id, created_at);
alter table public.post_comments enable row level security;
create policy comments_select on public.post_comments for select to authenticated using (public.is_room_member(room_id));
create policy comments_insert on public.post_comments for insert to authenticated with check (user_id = auth.uid() and public.is_room_member(room_id));
create policy comments_delete on public.post_comments for delete to authenticated using (user_id = auth.uid());
create trigger comments_created_at before insert on public.post_comments for each row execute function public.force_created_at();

alter publication supabase_realtime add table public.checklist_checks, public.post_likes, public.post_comments;
