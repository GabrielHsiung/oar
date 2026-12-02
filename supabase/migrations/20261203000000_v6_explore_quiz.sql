-- 同航 OAR — v6（2026-12-03）：探索公開房間＋申請加入＋房主核可；階段回顧的小測驗／反思題
-- 全部是「新增」或 create or replace／alter policy：不刪除任何東西。

-- ───────── 通知主題（kind 仍用 nudge，sender 為 null 以免被敲一下的冷卻擋住） ─────────
alter table public.notifications
  add column topic text check (topic is null or topic in ('join_request', 'join_approved', 'join_rejected', 'quiz'));

-- ───────── 加入申請 ─────────
create table public.join_requests (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  message text not null default '' check (char_length(message) <= 300),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null,
  unique (room_id, user_id)
);
create index on public.join_requests (room_id, status);
alter table public.join_requests enable row level security;
-- 自己的申請＋自己管理的房間的申請；新增與審核只走 RPC
create policy join_requests_select on public.join_requests for select to authenticated
  using (user_id = auth.uid() or public.is_room_admin(room_id));
create policy join_requests_delete on public.join_requests for delete to authenticated
  using (user_id = auth.uid() and status = 'pending');

-- 房主看得到申請人的名字和頭像
alter policy profiles_select on public.profiles
  using (
    id = auth.uid() or public.shares_room_with(id)
    or exists (select 1 from public.join_requests j where j.user_id = profiles.id and public.is_room_admin(j.room_id))
  );

-- 公開房間列表（不是成員也看得到的安全欄位）
create or replace function public.list_public_rooms()
returns table (
  id uuid, name text, description text, cover text, mission text, motivation text,
  start_date date, end_date date, goal_mode text, goal_type text, goal_unit text, goal_target numeric,
  member_count int, member_limit int, owner_name text, created_at timestamptz, my_status text
) language sql stable security definer set search_path = public as $$
  select r.id, r.name, r.description, r.cover, r.mission, r.motivation,
    r.start_date, r.end_date, r.goal_mode, r.goal_type, r.goal_unit, r.goal_target,
    (select count(*)::int from room_members m where m.room_id = r.id),
    r.member_limit,
    (select p.display_name from profiles p where p.id = r.created_by),
    r.created_at,
    case
      when exists (select 1 from room_members m where m.room_id = r.id and m.user_id = auth.uid()) then 'member'
      else (select j.status from join_requests j where j.room_id = r.id and j.user_id = auth.uid())
    end
  from rooms r
  where r.visibility = 'public' and r.status = 'active' and auth.uid() is not null
  order by r.created_at desc
  limit 200;
$$;
grant execute on function public.list_public_rooms() to authenticated;

create or replace function public.request_join(p_room uuid, p_message text default '')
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
grant execute on function public.request_join(uuid, text) to authenticated;

create or replace function public.decide_join_request(p_request uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  j join_requests;
  r rooms;
begin
  select * into j from join_requests where id = p_request;
  if not found then raise exception '找不到這個申請。'; end if;
  if not is_room_admin(j.room_id) then raise exception '只有房主可以審核。'; end if;
  if j.status <> 'pending' then raise exception '這個申請已經處理過了。'; end if;
  select * into r from rooms where id = j.room_id;
  if p_approve then
    if r.status <> 'active' then raise exception '這段旅程已經結束了。'; end if;
    if (select count(*) from room_members where room_id = j.room_id) >= r.member_limit then raise exception '房間已經滿員，先調高人數上限。'; end if;
    insert into room_members (room_id, user_id, role) values (j.room_id, j.user_id, 'member') on conflict do nothing;
    insert into activity_logs (room_id, user_id, activity_type) values (j.room_id, j.user_id, 'joined');
  end if;
  update join_requests set status = case when p_approve then 'approved' else 'rejected' end, decided_at = now(), decided_by = auth.uid()
    where id = p_request;
  insert into notifications (room_id, sender_id, target_user_id, kind, topic, body)
    values (j.room_id, null, j.user_id, 'nudge', case when p_approve then 'join_approved' else 'join_rejected' end,
      case when p_approve then '你已經加入「' || r.name || '」，一起出發吧！' else '「' || r.name || '」這次沒有通過你的加入申請。' end);
end;
$$;
grant execute on function public.decide_join_request(uuid, boolean) to authenticated;

-- ───────── 小測驗／反思題 ─────────
create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  closes_on date,
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);
create index on public.quizzes (room_id);
alter table public.quizzes enable row level security;
create policy quizzes_select on public.quizzes for select to authenticated using (public.is_room_member(room_id));
create policy quizzes_update on public.quizzes for update to authenticated using (public.is_room_admin(room_id)) with check (public.is_room_admin(room_id));
create policy quizzes_delete on public.quizzes for delete to authenticated using (public.is_room_admin(room_id));

create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  room_id uuid not null references public.rooms (id) on delete cascade,
  kind text not null default 'choice' check (kind in ('choice', 'text')),
  prompt text not null check (char_length(prompt) between 1 and 300),
  options jsonb not null default '[]'::jsonb,
  sort_order int not null default 0
);
create index on public.quiz_questions (quiz_id);
alter table public.quiz_questions enable row level security;
create policy quiz_questions_select on public.quiz_questions for select to authenticated using (public.is_room_member(room_id));

-- 正確答案分開放：房主一直看得到；成員作答後才看得到
create table public.quiz_keys (
  question_id uuid primary key references public.quiz_questions (id) on delete cascade,
  room_id uuid not null references public.rooms (id) on delete cascade,
  correct_index int not null check (correct_index >= 0)
);
alter table public.quiz_keys enable row level security;

create table public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  question_id uuid not null references public.quiz_questions (id) on delete cascade,
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  choice int,
  text_answer text not null default '' check (char_length(text_answer) <= 1000),
  created_at timestamptz not null default now(),
  unique (question_id, user_id)
);
create index on public.quiz_answers (quiz_id);
alter table public.quiz_answers enable row level security;
create policy quiz_answers_select on public.quiz_answers for select to authenticated using (public.is_room_member(room_id));
create policy quiz_answers_insert on public.quiz_answers for insert to authenticated
  with check (user_id = auth.uid() and public.is_room_member(room_id)
    and exists (select 1 from public.quiz_questions q where q.id = question_id and q.quiz_id = quiz_answers.quiz_id and q.room_id = quiz_answers.room_id)
    and exists (select 1 from public.quizzes z where z.id = quiz_answers.quiz_id and (z.closes_on is null or z.closes_on >= current_date)));
create trigger quiz_answers_created_at before insert on public.quiz_answers for each row execute function public.force_created_at();
create policy quiz_keys_select on public.quiz_keys for select to authenticated
  using (public.is_room_admin(room_id)
    or exists (select 1 from public.quiz_answers a where a.question_id = quiz_keys.question_id and a.user_id = auth.uid()));

-- 房主出題（題目、答案一次寫入，並通知成員）
create or replace function public.create_quiz(p jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  v_room uuid := (p ->> 'roomId')::uuid;
  v_quiz uuid := coalesce((p ->> 'id')::uuid, gen_random_uuid());
  q jsonb;
  qid uuid;
  idx int := 0;
  v_name text;
begin
  if not is_room_admin(v_room) then raise exception '只有房主可以出題。'; end if;
  if jsonb_array_length(coalesce(p -> 'questions', '[]'::jsonb)) = 0 then raise exception '至少要一題。'; end if;
  insert into quizzes (id, room_id, title, description, closes_on, created_by)
    values (v_quiz, v_room, p ->> 'title', coalesce(p ->> 'description', ''), nullif(p ->> 'closesOn', '')::date, me);
  for q in select * from jsonb_array_elements(p -> 'questions') loop
    insert into quiz_questions (id, quiz_id, room_id, kind, prompt, options, sort_order)
      values (coalesce((q ->> 'id')::uuid, gen_random_uuid()), v_quiz, v_room, coalesce(q ->> 'kind', 'choice'), q ->> 'prompt',
        coalesce(q -> 'options', '[]'::jsonb), idx)
      returning id into qid;
    if coalesce(q ->> 'kind', 'choice') = 'choice' and q ->> 'correctIndex' is not null then
      insert into quiz_keys (question_id, room_id, correct_index) values (qid, v_room, (q ->> 'correctIndex')::int);
    end if;
    idx := idx + 1;
  end loop;
  select name into v_name from rooms where id = v_room;
  insert into notifications (room_id, sender_id, target_user_id, kind, topic, body)
    select v_room, null, m.user_id, 'nudge', 'quiz', left('房主出了「' || (p ->> 'title') || '」，來回顧一下這段旅程吧！', 200)
    from room_members m where m.room_id = v_room and m.user_id <> me;
  return v_quiz;
end;
$$;
grant execute on function public.create_quiz(jsonb) to authenticated;

alter publication supabase_realtime add table public.join_requests, public.quizzes, public.quiz_questions, public.quiz_keys, public.quiz_answers;
