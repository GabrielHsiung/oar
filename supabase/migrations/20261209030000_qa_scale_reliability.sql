-- 拍拍 — QA（2026-12-09）：多人使用前的可靠性與效能修正。
-- 只有 create or replace function／trigger、alter policy、create index；不刪任何資料、欄位或政策。
--
-- 1. RLS 效能：讀取政策原本每一列都呼叫一次 is_room_member(room_id)／task_visible(task_id)
--    （security definer 函式不能被 planner 內聯 → 整張表逐列跑子查詢）。
--    本機 30 萬筆紀錄、5,000 人：一個人讀自己 300 筆紀錄要 2.8 秒；每次開 App／Realtime 重讀要讀 22 張表。
--    改成「我所在的房間 id 陣列」只算一次（InitPlan），再用 room_id = any(...) 比對、可以走索引。
--    語意完全相同（同一組房間、同一組私人任務規則）。
-- 2. 退出房間（或被房主移出）時，把我在那個房間的計時一起刪掉；
--    不然 task_sessions.user_id unique 會讓我之後任何任務都開不了計時，畫面上也看不到那個計時可以取消。
-- 3. finish_timer_v3 的備註截到 500 字（task_records.note 的上限），超過時不再整筆失敗。

-- ───────── 1. 只算一次的「我的房間」「我看不到的私人任務」「看得到的人」 ─────────

create or replace function public.my_room_ids()
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(room_id), '{}') from room_members where user_id = auth.uid();
$$;

create or replace function public.my_admin_room_ids()
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(room_id), '{}') from room_members where user_id = auth.uid() and role = 'admin';
$$;

-- 我所在房間裡、別人的私人任務（我看不到）
create or replace function public.hidden_task_ids()
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(t.id), '{}') from tasks t
  where t.is_private and t.owner_id is distinct from auth.uid()
    and t.room_id in (select room_id from room_members where user_id = auth.uid());
$$;

-- 看得到的人：我自己、同房間的人、申請加入我當房主的房間的人
create or replace function public.visible_profile_ids()
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct x.id), '{}') from (
    select auth.uid() as id
    union all
    select b.user_id from room_members a join room_members b on a.room_id = b.room_id where a.user_id = auth.uid()
    union all
    select j.user_id from join_requests j join room_members a on a.room_id = j.room_id and a.user_id = auth.uid() and a.role = 'admin'
  ) x where x.id is not null;
$$;

grant execute on function public.my_room_ids(), public.my_admin_room_ids(), public.hidden_task_ids(), public.visible_profile_ids() to authenticated;

-- ───────── 讀取政策（語意與原本相同） ─────────

alter policy profiles_select on public.profiles using (id = any ((select public.visible_profile_ids())::uuid[]));
alter policy rooms_select on public.rooms using (id = any ((select public.my_room_ids())::uuid[]));
alter policy members_select on public.room_members using (room_id = any ((select public.my_room_ids())::uuid[]));
alter policy revisions_select on public.mission_revisions using (room_id = any ((select public.my_room_ids())::uuid[]));
alter policy tasks_select on public.tasks
  using (room_id = any ((select public.my_room_ids())::uuid[]) and (not is_private or owner_id = (select auth.uid())));
alter policy goals_select on public.personal_goals
  using (room_id = any ((select public.my_room_ids())::uuid[])
    and (user_id = (select auth.uid()) or task_id <> all ((select public.hidden_task_ids())::uuid[])));
alter policy sessions_select on public.task_sessions using (room_id = any ((select public.my_room_ids())::uuid[]));
alter policy records_select on public.task_records
  using (room_id = any ((select public.my_room_ids())::uuid[])
    and (user_id = (select auth.uid()) or task_id <> all ((select public.hidden_task_ids())::uuid[])));
alter policy checklist_select on public.checklist_items
  using (room_id = any ((select public.my_room_ids())::uuid[]) and task_id <> all ((select public.hidden_task_ids())::uuid[]));
alter policy journal_select on public.journal_entries
  using (user_id = (select auth.uid()) or (visibility = 'room' and room_id = any ((select public.my_room_ids())::uuid[])));
alter policy activity_select on public.activity_logs using (room_id = any ((select public.my_room_ids())::uuid[]));
alter policy reactions_select on public.reactions using (room_id = any ((select public.my_room_ids())::uuid[]));
alter policy messages_select on public.messages using (room_id = any ((select public.my_room_ids())::uuid[]));
alter policy notifications_select on public.notifications
  using (target_user_id = (select auth.uid()) or sender_id = (select auth.uid()));
alter policy checks_select on public.checklist_checks using (room_id = any ((select public.my_room_ids())::uuid[]));
alter policy likes_select on public.post_likes using (room_id = any ((select public.my_room_ids())::uuid[]));
alter policy comments_select on public.post_comments using (room_id = any ((select public.my_room_ids())::uuid[]));
alter policy join_requests_select on public.join_requests
  using (user_id = (select auth.uid()) or room_id = any ((select public.my_admin_room_ids())::uuid[]));
alter policy quizzes_select on public.quizzes using (room_id = any ((select public.my_room_ids())::uuid[]));
alter policy quiz_questions_select on public.quiz_questions using (room_id = any ((select public.my_room_ids())::uuid[]));
alter policy quiz_answers_select on public.quiz_answers using (room_id = any ((select public.my_room_ids())::uuid[]));

-- 讀取時會用到的索引（room_id = any(...) 才走得了索引）
create index if not exists reactions_room_created_idx on public.reactions (room_id, created_at);
create index if not exists task_sessions_room_idx on public.task_sessions (room_id);
create index if not exists personal_goals_room_idx on public.personal_goals (room_id);
create index if not exists quiz_answers_room_idx on public.quiz_answers (room_id);
create index if not exists quiz_questions_room_idx on public.quiz_questions (room_id);
create index if not exists checklist_items_room_idx on public.checklist_items (room_id);
create index if not exists notifications_sender_idx on public.notifications (sender_id, created_at desc);
create index if not exists task_records_room_created_idx on public.task_records (room_id, created_at);

-- ───────── 2. 退出房間時清掉在那個房間的計時 ─────────

create or replace function public.drop_sessions_on_leave()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from task_sessions where user_id = old.user_id and room_id = old.room_id;
  return old;
end;
$$;

create or replace trigger room_members_drop_sessions after delete on public.room_members
  for each row execute function public.drop_sessions_on_leave();

-- ───────── 3. 結束計時：備註不超過紀錄欄位上限 ─────────

create or replace function public.finish_timer_v3(p_id uuid, p_tz text default 'Asia/Taipei', p_note text default '', p_photo text default null)
returns numeric language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  s task_sessions;
  secs numeric;
  mins numeric;
begin
  delete from task_sessions where user_id = me returning * into s;
  if not found then raise exception '沒有進行中的計時。'; end if;
  secs := s.accumulated_seconds + case when s.status = 'running' then extract(epoch from now() - s.resumed_at) else 0 end;
  if secs < 60 then return 0; end if;
  mins := round(secs / 60.0, 1);
  insert into task_records (id, room_id, task_id, user_id, value, record_date, note, photo, record_source, start_photo, start_note)
    values (coalesce(p_id, gen_random_uuid()), s.room_id, s.task_id, me, mins, (s.start_time at time zone coalesce(nullif(p_tz, ''), 'Asia/Taipei'))::date,
      left(coalesce(p_note, ''), 500), nullif(p_photo, ''), 'timer', s.start_photo, s.start_note);
  return mins;
end;
$$;
grant execute on function public.finish_timer_v3(uuid, text, text, text) to authenticated;
