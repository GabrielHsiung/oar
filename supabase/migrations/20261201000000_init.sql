-- 同航 OAR — 初始資料庫（WORKBOOK G-2、G-3）
-- 資料表對應 PRD §15；欄位為 src/lib/types.ts 的 snake_case。
-- 權限原則（PRD §15、§18）：
--   * 只有房間成員能讀房間資料，不同房間互不可見。
--   * 私人日誌只有作者能讀。
--   * 成員只能新增／修改自己的紀錄。
--   * 加入房間、建立房間、計時器起停走 security definer 函式，由伺服器時間計算時長。
--   * 共同使命修改由 trigger 自動留下紀錄，前端無法略過。

create extension if not exists pgcrypto;

-- ───────────────────────── 資料表 ─────────────────────────

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 30),
  avatar_tone text not null default 'sea' check (avatar_tone in ('sea', 'leaf', 'sun', 'coral', 'sand')),
  created_at timestamptz not null default now()
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  description text not null default '' check (char_length(description) <= 300),
  cover text not null default 'boat' check (cover in ('boat', 'book', 'run', 'code', 'pen', 'mountain')),
  mission text not null check (char_length(mission) between 1 and 500),
  motivation text not null check (char_length(motivation) between 1 and 1000),
  hoped_change text not null default '' check (char_length(hoped_change) <= 1000),
  expected_outcome text not null default '' check (char_length(expected_outcome) <= 1000),
  start_date date not null,
  end_date date not null,
  goal_type text not null check (goal_type in ('time', 'count', 'quantity', 'pages', 'distance', 'checklist')),
  goal_unit text not null check (char_length(goal_unit) between 1 and 20),
  goal_target numeric not null check (goal_target > 0),
  invite_code text not null unique check (invite_code ~ '^[A-Z0-9]{6}$'),
  visibility text not null default 'private' check (visibility in ('private', 'public')),
  member_limit int not null default 8 check (member_limit between 2 and 50),
  status text not null default 'active' check (status in ('active', 'ended')),
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create table public.room_members (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  rest_dates date[] not null default '{}',
  unique (room_id, user_id)
);
create index on public.room_members (user_id);

create table public.mission_revisions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  field text not null check (field in ('mission', 'motivation', 'hopedChange', 'expectedOutcome')),
  before text not null,
  after text not null,
  edited_by uuid not null references public.profiles (id),
  edited_at timestamptz not null default now()
);
create index on public.mission_revisions (room_id);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  description text not null default '',
  tracking_type text not null check (tracking_type in ('time', 'quantity', 'checklist', 'free')),
  target_value numeric not null default 0 check (target_value >= 0),
  target_period text not null default 'daily' check (target_period in ('daily', 'weekly', 'total')),
  unit text not null default '',
  counts_toward_room boolean not null default false,
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  unique (id, room_id)
);
create index on public.tasks (room_id);

create table public.personal_goals (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null,
  task_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  target_value numeric not null check (target_value >= 0),
  active boolean not null default true,
  unique (task_id, user_id),
  foreign key (task_id, room_id) references public.tasks (id, room_id) on delete cascade
);

-- 進行中的計時；user_id 唯一 = 一個人同時只能有一個計時器（PRD §6.1）
create table public.task_sessions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null,
  task_id uuid not null,
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  start_time timestamptz not null default now(),
  resumed_at timestamptz,
  accumulated_seconds numeric not null default 0 check (accumulated_seconds >= 0),
  status text not null check (status in ('running', 'paused')),
  foreign key (task_id, room_id) references public.tasks (id, room_id) on delete cascade,
  check ((status = 'running') = (resumed_at is not null))
);

create table public.task_records (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null,
  task_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  value numeric not null check (value >= 0 and value <= 100000),
  record_date date not null,
  note text not null default '' check (char_length(note) <= 500),
  record_source text not null check (record_source in ('timer', 'manual', 'input')),
  created_at timestamptz not null default now(),
  foreign key (task_id, room_id) references public.tasks (id, room_id) on delete cascade
);
create index on public.task_records (room_id, record_date);
create index on public.task_records (task_id, user_id);

create table public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null,
  task_id uuid not null,
  -- null = 房間共同里程碑；有值 = 個人 Checklist
  user_id uuid references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  is_completed boolean not null default false,
  completed_at timestamptz,
  completed_by uuid references public.profiles (id),
  sort_order int not null default 0,
  foreign key (task_id, room_id) references public.tasks (id, room_id) on delete cascade
);
create index on public.checklist_items (task_id);

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  entry_date date not null,
  content text not null check (char_length(content) between 1 and 5000),
  visibility text not null default 'private' check (visibility in ('private', 'room')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.journal_entries (room_id, entry_date);

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  activity_type text not null check (activity_type in (
    'joined', 'task_started', 'task_completed', 'record_added', 'journal_shared',
    'milestone', 'mission_updated', 'rest_day', 'journey_ended')),
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.activity_logs (room_id, created_at desc);

create table public.reactions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  target_user_id uuid not null references public.profiles (id) on delete cascade,
  related_activity_id uuid references public.activity_logs (id) on delete cascade,
  reaction_type text not null check (reaction_type in ('cheer', 'great', 'keep_going', 'heart')),
  created_at timestamptz not null default now(),
  unique (sender_id, related_activity_id, reaction_type),
  check (sender_id <> target_user_id)
);

-- ───────────────────────── 權限輔助函式 ─────────────────────────
-- security definer 避免 RLS 互相遞迴；只回傳布林值，不洩漏資料。

create or replace function public.is_room_member(p_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from room_members where room_id = p_room and user_id = auth.uid());
$$;

create or replace function public.is_room_admin(p_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from room_members where room_id = p_room and user_id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_room_active(p_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from rooms where id = p_room and status = 'active');
$$;

create or replace function public.shares_room_with(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from room_members a join room_members b on a.room_id = b.room_id
    where a.user_id = auth.uid() and b.user_id = p_user
  );
$$;

-- ───────────────────────── RLS ─────────────────────────

alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.mission_revisions enable row level security;
alter table public.tasks enable row level security;
alter table public.personal_goals enable row level security;
alter table public.task_sessions enable row level security;
alter table public.task_records enable row level security;
alter table public.checklist_items enable row level security;
alter table public.journal_entries enable row level security;
alter table public.activity_logs enable row level security;
alter table public.reactions enable row level security;

-- profiles：自己＋同房間的人看得到；只能改自己
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_room_with(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- rooms：成員可讀；管理員可改（建立走 create_room）
create policy rooms_select on public.rooms for select to authenticated
  using (public.is_room_member(id));
create policy rooms_update on public.rooms for update to authenticated
  using (public.is_room_admin(id)) with check (public.is_room_admin(id));

-- room_members：成員互相看得到；只能改自己的休息日（欄位權限見下）；可以自己退出，管理員可移除成員
create policy members_select on public.room_members for select to authenticated
  using (public.is_room_member(room_id));
create policy members_update on public.room_members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy members_delete on public.room_members for delete to authenticated
  using (user_id = auth.uid() or (public.is_room_admin(room_id) and role <> 'admin'));

-- mission_revisions：只能讀（由 trigger 寫入）
create policy revisions_select on public.mission_revisions for select to authenticated
  using (public.is_room_member(room_id));

-- tasks：成員可讀；管理員可增改刪
create policy tasks_select on public.tasks for select to authenticated using (public.is_room_member(room_id));
create policy tasks_insert on public.tasks for insert to authenticated
  with check (public.is_room_admin(room_id) and created_by = auth.uid());
create policy tasks_update on public.tasks for update to authenticated
  using (public.is_room_admin(room_id)) with check (public.is_room_admin(room_id));
create policy tasks_delete on public.tasks for delete to authenticated using (public.is_room_admin(room_id));

-- personal_goals：成員可讀；只能設定自己的
create policy goals_select on public.personal_goals for select to authenticated using (public.is_room_member(room_id));
create policy goals_insert on public.personal_goals for insert to authenticated
  with check (user_id = auth.uid() and public.is_room_member(room_id));
create policy goals_update on public.personal_goals for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy goals_delete on public.personal_goals for delete to authenticated using (user_id = auth.uid());

-- task_sessions：成員可讀（看見誰正在進行）；寫入只走計時器函式
create policy sessions_select on public.task_sessions for select to authenticated using (public.is_room_member(room_id));

-- task_records：成員可讀；只能新增／修改／刪除自己的，且房間要進行中
create policy records_select on public.task_records for select to authenticated using (public.is_room_member(room_id));
create policy records_insert on public.task_records for insert to authenticated
  with check (user_id = auth.uid() and public.is_room_member(room_id) and public.is_room_active(room_id));
create policy records_update on public.task_records for update to authenticated
  using (user_id = auth.uid() and public.is_room_active(room_id))
  with check (user_id = auth.uid() and public.is_room_active(room_id));
create policy records_delete on public.task_records for delete to authenticated
  using (user_id = auth.uid() and public.is_room_active(room_id));

-- checklist_items：成員可讀；共同項目所有成員可新增與勾選，個人項目只有本人
create policy checklist_select on public.checklist_items for select to authenticated
  using (public.is_room_member(room_id));
create policy checklist_insert on public.checklist_items for insert to authenticated
  with check (public.is_room_member(room_id) and public.is_room_active(room_id) and (user_id is null or user_id = auth.uid()));
create policy checklist_update on public.checklist_items for update to authenticated
  using (public.is_room_member(room_id) and public.is_room_active(room_id) and (user_id is null or user_id = auth.uid()))
  with check (public.is_room_member(room_id) and (user_id is null or user_id = auth.uid())
    and (completed_by is null or completed_by = auth.uid() or not is_completed));
create policy checklist_delete on public.checklist_items for delete to authenticated
  using (user_id = auth.uid() or (user_id is null and public.is_room_admin(room_id)));

-- journal_entries：自己的全部＋房間共享（PRD §10.2）
create policy journal_select on public.journal_entries for select to authenticated
  using (user_id = auth.uid() or (visibility = 'room' and public.is_room_member(room_id)));
create policy journal_insert on public.journal_entries for insert to authenticated
  with check (user_id = auth.uid() and public.is_room_member(room_id));
create policy journal_update on public.journal_entries for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy journal_delete on public.journal_entries for delete to authenticated using (user_id = auth.uid());

-- activity_logs：成員可讀；只能以自己名義寫入
create policy activity_select on public.activity_logs for select to authenticated using (public.is_room_member(room_id));
create policy activity_insert on public.activity_logs for insert to authenticated
  with check (user_id = auth.uid() and public.is_room_member(room_id));

-- reactions：成員可讀；送給同房間的其他人；可以收回自己送的
create policy reactions_select on public.reactions for select to authenticated using (public.is_room_member(room_id));
create policy reactions_insert on public.reactions for insert to authenticated
  with check (
    sender_id = auth.uid() and public.is_room_member(room_id)
    and exists (select 1 from public.room_members m where m.room_id = reactions.room_id and m.user_id = reactions.target_user_id)
  );
create policy reactions_delete on public.reactions for delete to authenticated using (sender_id = auth.uid());

-- 欄位層級權限：成員只能改自己的休息日，不能把自己升為管理員
revoke update on public.room_members from authenticated;
grant update (rest_dates) on public.room_members to authenticated;
-- 房間的建立者、邀請碼、建立時間不能被改
revoke update on public.rooms from authenticated;
grant update (name, description, cover, mission, motivation, hoped_change, expected_outcome,
  start_date, end_date, goal_unit, goal_target, member_limit, status, visibility) on public.rooms to authenticated;
-- 紀錄只能改數值與備註
revoke update on public.task_records from authenticated;
grant update (value, note) on public.task_records to authenticated;
-- 日誌只能改內容、隱私
revoke update on public.journal_entries from authenticated;
grant update (content, visibility, updated_at) on public.journal_entries to authenticated;
-- 個人目標
revoke update on public.personal_goals from authenticated;
grant update (target_value, active) on public.personal_goals to authenticated;
-- 計時器只能透過函式修改
revoke insert, update, delete on public.task_sessions from authenticated;

-- ───────────────────────── Triggers ─────────────────────────

-- 新使用者 → 自動建立 profile（顯示名稱取 metadata 或 email 前綴）
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, display_name)
  values (
    new.id,
    left(coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(coalesce(new.email, '旅人'), '@', 1)), 30)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 共同使命被修改 → 留下紀錄（PRD §5.2：不應無聲改變原本的約定）
create or replace function public.log_mission_revision()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  editor uuid := coalesce(auth.uid(), new.created_by);
begin
  if new.mission is distinct from old.mission then
    insert into mission_revisions (room_id, field, before, after, edited_by) values (new.id, 'mission', old.mission, new.mission, editor);
  end if;
  if new.motivation is distinct from old.motivation then
    insert into mission_revisions (room_id, field, before, after, edited_by) values (new.id, 'motivation', old.motivation, new.motivation, editor);
  end if;
  if new.hoped_change is distinct from old.hoped_change then
    insert into mission_revisions (room_id, field, before, after, edited_by) values (new.id, 'hopedChange', old.hoped_change, new.hoped_change, editor);
  end if;
  if new.expected_outcome is distinct from old.expected_outcome then
    insert into mission_revisions (room_id, field, before, after, edited_by) values (new.id, 'expectedOutcome', old.expected_outcome, new.expected_outcome, editor);
  end if;
  return new;
end;
$$;
create trigger rooms_mission_revision after update on public.rooms
  for each row execute function public.log_mission_revision();

-- 已結束的旅程不能重新打開（避免竄改成果）
create or replace function public.guard_room_status()
returns trigger language plpgsql as $$
begin
  if old.status = 'ended' and new.status <> 'ended' then
    raise exception '旅程已結束，不能重新開始';
  end if;
  return new;
end;
$$;
create trigger rooms_guard_status before update on public.rooms
  for each row execute function public.guard_room_status();

-- 日誌更新時間
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger journal_touch before update on public.journal_entries
  for each row execute function public.touch_updated_at();

-- ───────────────────────── RPC ─────────────────────────

create or replace function public.generate_invite_code()
returns text language plpgsql volatile set search_path = public as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from rooms where invite_code = code);
  end loop;
  return code;
end;
$$;

-- 建立房間（房間＋管理員＋任務＋初始 Checklist，一次完成）
-- p 的格式見 src/lib/store/supabase-backend.ts 的 createRoom
create or replace function public.create_room(p jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  new_room uuid := coalesce((p ->> 'id')::uuid, gen_random_uuid());
  t jsonb;
  task_id uuid;
  item text;
  idx int;
  goal_target numeric;
begin
  if me is null then raise exception '請先登入'; end if;

  insert into rooms (id, name, description, cover, mission, motivation, hoped_change, expected_outcome,
    start_date, end_date, goal_type, goal_unit, goal_target, invite_code, member_limit, created_by)
  values (
    new_room, p ->> 'name', coalesce(p ->> 'description', ''), coalesce(p ->> 'cover', 'boat'),
    p ->> 'mission', p ->> 'motivation', coalesce(p ->> 'hopedChange', ''), coalesce(p ->> 'expectedOutcome', ''),
    (p ->> 'startDate')::date, (p ->> 'endDate')::date, p ->> 'goalType', p ->> 'goalUnit',
    (p ->> 'goalTarget')::numeric, generate_invite_code(), coalesce((p ->> 'memberLimit')::int, 8), me
  );
  insert into room_members (room_id, user_id, role) values (new_room, me, 'admin');

  for t in select * from jsonb_array_elements(coalesce(p -> 'tasks', '[]'::jsonb)) loop
    insert into tasks (id, room_id, title, description, tracking_type, target_value, target_period, unit, counts_toward_room, created_by)
    values (
      coalesce((t ->> 'id')::uuid, gen_random_uuid()), new_room, t ->> 'title', coalesce(t ->> 'description', ''),
      t ->> 'trackingType', coalesce((t ->> 'targetValue')::numeric, 0), coalesce(t ->> 'targetPeriod', 'daily'),
      case when t ->> 'trackingType' = 'time' then '分鐘' else coalesce(t ->> 'unit', '') end,
      coalesce((t ->> 'countsTowardRoom')::boolean, false), me
    ) returning id into task_id;
    idx := 0;
    for item in select jsonb_array_elements_text(coalesce(t -> 'checklist', '[]'::jsonb)) loop
      insert into checklist_items (room_id, task_id, user_id, title, sort_order) values (new_room, task_id, null, item, idx);
      idx := idx + 1;
    end loop;
  end loop;

  -- Checklist 型房間：共同目標＝里程碑數量
  if p ->> 'goalType' = 'checklist' then
    select count(*) into goal_target from checklist_items c join tasks k on k.id = c.task_id
      where c.room_id = new_room and c.user_id is null and k.counts_toward_room;
    if goal_target > 0 then update rooms set goal_target = goal_target where id = new_room; end if;
  end if;

  insert into activity_logs (room_id, user_id, activity_type) values (new_room, me, 'joined');
  return new_room;
end;
$$;

-- 用邀請碼加入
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
  if r.status = 'ended' then raise exception '這段旅程已經結束了。'; end if;
  select count(*) into n from room_members where room_id = r.id;
  if n >= r.member_limit then raise exception '這個房間已經滿員了。'; end if;
  insert into room_members (room_id, user_id, role) values (r.id, me, 'member');
  insert into activity_logs (room_id, user_id, activity_type) values (r.id, me, 'joined');
  return r.id;
end;
$$;

-- 計時器：開始（同時只能一個，由 task_sessions.user_id unique 保證）
create or replace function public.start_timer(p_task uuid)
returns public.task_sessions language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  k tasks%rowtype;
  s task_sessions;
begin
  if me is null then raise exception '請先登入'; end if;
  select * into k from tasks where id = p_task;
  if not found or not is_room_member(k.room_id) then raise exception '找不到任務。'; end if;
  if k.tracking_type <> 'time' then raise exception '這個任務不是時間型。'; end if;
  if not is_room_active(k.room_id) then raise exception '這段旅程已經結束了。'; end if;
  if exists (select 1 from task_sessions where user_id = me) then raise exception '還有其他任務在計時中，請先結束它。'; end if;
  insert into task_sessions (room_id, task_id, user_id, start_time, resumed_at, status)
    values (k.room_id, k.id, me, now(), now(), 'running') returning * into s;
  insert into activity_logs (room_id, user_id, activity_type, metadata)
    values (k.room_id, me, 'task_started', jsonb_build_object('taskTitle', k.title));
  return s;
end;
$$;

create or replace function public.pause_timer()
returns public.task_sessions language plpgsql security definer set search_path = public as $$
declare s task_sessions;
begin
  update task_sessions
    set accumulated_seconds = accumulated_seconds + extract(epoch from now() - resumed_at), resumed_at = null, status = 'paused'
    where user_id = auth.uid() and status = 'running' returning * into s;
  if not found then raise exception '沒有進行中的計時。'; end if;
  return s;
end;
$$;

create or replace function public.resume_timer()
returns public.task_sessions language plpgsql security definer set search_path = public as $$
declare s task_sessions;
begin
  update task_sessions set resumed_at = now(), status = 'running'
    where user_id = auth.uid() and status = 'paused' returning * into s;
  if not found then raise exception '沒有暫停中的計時。'; end if;
  return s;
end;
$$;

-- 結束：由伺服器時間算出時長，存成一筆紀錄；不到 1 分鐘不存。回傳分鐘數（0 = 沒存）
-- p_tz：使用者時區，用來決定紀錄日期（PRD §15：時間紀錄需要處理時區）
create or replace function public.finish_timer(p_tz text default 'Asia/Taipei')
returns numeric language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  s task_sessions;
  k tasks%rowtype;
  secs numeric;
  mins numeric;
begin
  delete from task_sessions where user_id = me returning * into s;
  if not found then raise exception '沒有進行中的計時。'; end if;
  secs := s.accumulated_seconds + case when s.status = 'running' then extract(epoch from now() - s.resumed_at) else 0 end;
  if secs < 60 then return 0; end if;
  mins := round(secs / 60.0, 1);
  select * into k from tasks where id = s.task_id;
  insert into task_records (room_id, task_id, user_id, value, record_date, record_source)
    values (s.room_id, s.task_id, me, mins, (s.start_time at time zone p_tz)::date, 'timer');
  insert into activity_logs (room_id, user_id, activity_type, metadata)
    values (s.room_id, me, 'record_added', jsonb_build_object('taskTitle', k.title, 'value', round(mins), 'unit', '分鐘'));
  return mins;
end;
$$;

create or replace function public.cancel_timer()
returns void language sql security definer set search_path = public as $$
  delete from task_sessions where user_id = auth.uid();
$$;

-- 結束旅程（管理員）
create or replace function public.end_journey(p_room uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_room_admin(p_room) then raise exception '只有管理員可以結束旅程。'; end if;
  update rooms set status = 'ended' where id = p_room;
  delete from task_sessions where room_id = p_room;
  insert into activity_logs (room_id, user_id, activity_type) values (p_room, auth.uid(), 'journey_ended');
end;
$$;

-- ───────────────────────── 共同進度（伺服器計算，PRD §15） ─────────────────────────

create or replace view public.room_progress with (security_invoker = true) as
select
  r.id as room_id,
  r.goal_type,
  r.goal_unit,
  case when r.goal_type = 'checklist'
    then (select count(*) from checklist_items c join tasks k on k.id = c.task_id
          where c.room_id = r.id and c.user_id is null and k.counts_toward_room and c.is_completed)
    else coalesce((select sum(t.value) from task_records t join tasks k on k.id = t.task_id
          where t.room_id = r.id and k.counts_toward_room), 0)
  end as completed,
  case when r.goal_type = 'checklist'
    then greatest(1, (select count(*) from checklist_items c join tasks k on k.id = c.task_id
          where c.room_id = r.id and c.user_id is null and k.counts_toward_room))
    else r.goal_target
  end as target
from public.rooms r;

-- ───────────────────────── 權限與 Realtime ─────────────────────────

revoke all on function public.create_room(jsonb), public.join_room(text), public.start_timer(uuid),
  public.pause_timer(), public.resume_timer(), public.finish_timer(text), public.cancel_timer(),
  public.end_journey(uuid) from public, anon;
grant execute on function public.create_room(jsonb), public.join_room(text), public.start_timer(uuid),
  public.pause_timer(), public.resume_timer(), public.finish_timer(text), public.cancel_timer(),
  public.end_journey(uuid) to authenticated;
revoke all on function public.generate_invite_code() from public, anon, authenticated;
grant select on public.room_progress to authenticated;

-- 讓成員狀態、動態、紀錄即時更新（Realtime 也會套用 RLS）
alter publication supabase_realtime add table
  public.rooms, public.room_members, public.tasks, public.task_sessions, public.task_records,
  public.checklist_items, public.journal_entries, public.activity_logs, public.reactions, public.mission_revisions;
