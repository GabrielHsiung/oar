-- 資料庫權限與流程測試（對應 PRD §18 驗收清單）
-- A = 房間建立者、B = 透過邀請碼加入、C = 外人

\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set B '''bbbbbbbb-0000-0000-0000-000000000002'''
\set C '''cccccccc-0000-0000-0000-000000000003'''

insert into auth.users (id, email, raw_user_meta_data) values
  (:A, 'a@example.com', '{"display_name":"小明"}'),
  (:B, 'b@example.com', '{}'),
  (:C, 'c@example.com', '{}');

do $$ begin
  assert (select count(*) from public.profiles) = 3, '註冊後應自動建立 profile';
  assert (select display_name from public.profiles where id = 'bbbbbbbb-0000-0000-0000-000000000002') = 'b', '沒填名字時用 email 前綴';
end $$;
-- 推播的勿擾時段與每日上限照「現在的時間」判斷：測試帳號先關掉，免得半夜跑測試時結果不同（M4 的測試另外指定時間）
insert into public.push_prefs (user_id, quiet_enabled, daily_cap) values
  ('aaaaaaaa-0000-0000-0000-000000000001', false, 10),
  ('bbbbbbbb-0000-0000-0000-000000000002', false, 10),
  ('cccccccc-0000-0000-0000-000000000003', false, 10);

-- 以某人身分執行
create function pg_temp.login(u uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u::text, false);
$$;
create function pg_temp.expect_error(sql text, label text) returns void language plpgsql as $$
begin
  execute sql;
  raise exception '應該失敗卻成功：%', label;
exception when others then
  if sqlerrm like '應該失敗卻成功%' then raise; end if;
end;
$$;
create table pg_temp.ctx (k text primary key, v text);
grant all on pg_temp.ctx to authenticated;
grant execute on all functions in schema pg_temp to authenticated;

-- ── 1. A 建立房間（使用者 A 可以註冊並建立房間、設定初衷及目標）
select pg_temp.login(:A);
set role authenticated;
insert into pg_temp.ctx values ('room', public.create_room(jsonb_build_object(
  'name', '30 天讀經同行', 'mission', '30 天一起讀完馬太福音', 'motivation', '更認識耶穌',
  'startDate', current_date - 3, 'endDate', current_date + 26,
  'goalType', 'time', 'goalUnit', '分鐘', 'goalTarget', 1000,
  'tasks', jsonb_build_array(
    jsonb_build_object('title', '每日讀經', 'trackingType', 'time', 'targetValue', 20, 'countsTowardRoom', true),
    jsonb_build_object('title', '章數', 'trackingType', 'quantity', 'targetValue', 1, 'unit', '章'),
    jsonb_build_object('title', '里程碑', 'trackingType', 'checklist', 'checklist', jsonb_build_array('第 1–7 章', '第 8–14 章'))
  ))
)::text);
insert into pg_temp.ctx select 'code', invite_code from public.rooms;
insert into pg_temp.ctx select 'task', id::text from public.tasks where title = '每日讀經';
insert into pg_temp.ctx select 'qty', id::text from public.tasks where title = '章數';
do $$ begin
  assert (select count(*) from public.rooms) = 1, 'A 看得到自己的房間';
  assert (select role from public.room_members) = 'admin', '建立者是管理員';
  assert (select count(*) from public.checklist_items) = 2, '初始 checklist';
  assert (select invite_code ~ '^[A-Z0-9]{6}$' from public.rooms), '邀請碼格式';
end $$;
reset role;

-- ── 2. 外人看不到房間，也不能用直接查詢猜邀請碼
select pg_temp.login(:B);
set role authenticated;
do $$ begin
  assert (select count(*) from public.rooms) = 0, '非成員看不到房間';
  assert (select count(*) from public.tasks) = 0, '非成員看不到任務';
end $$;
select pg_temp.expect_error($$select public.join_room('ZZZZZZ')$$, '錯誤邀請碼');

-- ── 3. B 用邀請碼加入，看到相同的房間
select public.join_room((select v from pg_temp.ctx where k = 'code'));
do $$ begin
  assert (select count(*) from public.rooms) = 1, 'B 加入後看得到房間';
  assert (select count(*) from public.room_members) = 2, 'B 看得到兩位成員';
  assert (select count(*) from public.profiles) = 2, 'B 看得到 A 的 profile，看不到 C';
end $$;
-- B 不能把自己升為管理員
select pg_temp.expect_error($$update public.room_members set role = 'admin' where user_id = auth.uid()$$, '自己升管理員');
-- B 可以設休息日
update public.room_members set rest_dates = array[current_date] where user_id = auth.uid();
-- B 不能改共同使命（不是管理員）：RLS 讓更新筆數為 0
do $$
declare n int;
begin
  update public.rooms set mission = '被竄改' where true;
  get diagnostics n = row_count;
  assert n = 0, '一般成員不能改共同使命';
end $$;
reset role;

-- ── 4. A 開始計時；B 看得到 A 正在進行任務；同時只能一個計時器
select pg_temp.login(:A);
set role authenticated;
select public.start_timer((select v::uuid from pg_temp.ctx where k = 'task'));
select pg_temp.expect_error($$select public.start_timer((select v::uuid from pg_temp.ctx where k = 'task'))$$, '重複開始計時');
select pg_temp.expect_error($$insert into public.task_sessions (room_id, task_id, user_id, status, resumed_at) select room_id, id, auth.uid(), 'running', now() from public.tasks limit 1$$, '直接寫 sessions');
reset role;

select pg_temp.login(:B);
set role authenticated;
do $$ begin
  assert (select count(*) from public.task_sessions where status = 'running') = 1, 'B 看得到 A 正在計時';
end $$;
select pg_temp.expect_error($$select public.pause_timer()$$, 'B 不能暫停 A 的計時');
reset role;

-- 模擬已經過 25 分鐘（只有測試用超級使用者能改）
update public.task_sessions set start_time = now() - interval '25 minutes', resumed_at = now() - interval '25 minutes';

-- ── 5. A 暫停、繼續、結束 → 紀錄正確保存
select pg_temp.login(:A);
set role authenticated;
select public.pause_timer();
select public.resume_timer();
reset role;
update public.task_sessions set resumed_at = now() - interval '5 minutes';
select pg_temp.login(:A);
set role authenticated;
do $$
declare m numeric;
begin
  m := public.finish_timer('Asia/Taipei');
  assert m between 29.9 and 30.2, format('暫停前 25 分＋暫停後 5 分應約 30 分鐘，實際 %s', m);
  assert (select count(*) from public.task_sessions) = 0, '結束後 session 移除';
  assert (select record_source from public.task_records) = 'timer', '計時紀錄來源';
end $$;
-- 不到 1 分鐘不存
select public.start_timer((select v::uuid from pg_temp.ctx where k = 'task'));
do $$ begin assert public.finish_timer() = 0, '不到 1 分鐘回傳 0'; end $$;

-- ── 6. A 手動新增時間（標示為手動）
insert into public.task_records (room_id, task_id, user_id, value, record_date, record_source)
  select room_id, id, auth.uid(), 45, current_date, 'manual' from public.tasks where title = '每日讀經';
-- 不能替別人新增紀錄
select pg_temp.expect_error($$insert into public.task_records (room_id, task_id, user_id, value, record_date, record_source)
  select room_id, id, 'bbbbbbbb-0000-0000-0000-000000000002', 10, current_date, 'manual' from public.tasks where title = '每日讀經'$$, '替別人新增紀錄');
-- 不能把紀錄寫到另一個房間的任務（任務與房間必須相符）
select pg_temp.expect_error($$insert into public.task_records (room_id, task_id, user_id, value, record_date, record_source)
  values (gen_random_uuid(), (select v::uuid from pg_temp.ctx where k = 'task'), auth.uid(), 10, current_date, 'manual')$$, '房間與任務不符');
do $$ begin
  assert (select sum(value) from public.task_records where record_date = current_date) between 74.9 and 75.2, 'A 今日累積約 75 分鐘';
end $$;
-- 私人與共享日誌
insert into public.journal_entries (room_id, user_id, entry_date, content, visibility)
  select id, auth.uid(), current_date, 'A 的私人心得', 'private' from public.rooms;
insert into public.journal_entries (room_id, user_id, entry_date, content, visibility)
  select id, auth.uid(), current_date, 'A 的共享心得', 'room' from public.rooms;
-- 修改共同使命 → 自動留下紀錄
update public.rooms set mission = '30 天一起讀完馬太福音，合計 1000 分鐘';
do $$ begin
  assert (select count(*) from public.mission_revisions) = 1, '共同使命修改留下紀錄';
  assert (select before from public.mission_revisions) = '30 天一起讀完馬太福音', '紀錄保留原本內容';
end $$;
-- 不能直接偽造修改紀錄
select pg_temp.expect_error($$insert into public.mission_revisions (room_id, field, before, after, edited_by) select id, 'mission', 'x', 'y', auth.uid() from public.rooms$$, '偽造修改紀錄');
reset role;

-- ── 7. B 的紀錄形成共同進度；B 不能改 A 的紀錄；私人心得看不到
select pg_temp.login(:B);
set role authenticated;
insert into public.task_records (room_id, task_id, user_id, value, record_date, record_source)
  select room_id, id, auth.uid(), 25, current_date, 'manual' from public.tasks where title = '每日讀經';
do $$
declare n int;
begin
  update public.task_records set value = 999 where user_id <> auth.uid();
  get diagnostics n = row_count;
  assert n = 0, 'B 不能修改 A 的紀錄';
  delete from public.task_records where user_id <> auth.uid();
  get diagnostics n = row_count;
  assert n = 0, 'B 不能刪除 A 的紀錄';
  assert (select completed from public.room_progress_all) between 99.9 and 100.2, format('共同進度應約 100 分鐘，實際 %s', (select completed from public.room_progress_all));
  assert (select count(*) from public.journal_entries) = 1, 'B 只看得到 A 的共享心得';
  assert (select content from public.journal_entries) = 'A 的共享心得', '私人心得不會被其他成員看見';
  assert (select count(*) from public.mission_revisions) = 1, '成員看得到使命修改紀錄';
end $$;
-- 共同里程碑：成員可以勾選
update public.checklist_items set is_completed = true, completed_at = now(), completed_by = auth.uid() where sort_order = 0;
-- 不能冒名勾選
select pg_temp.expect_error($$update public.checklist_items set is_completed = true, completed_by = 'aaaaaaaa-0000-0000-0000-000000000001' where sort_order = 1$$, '冒名勾選');
-- 鼓勵：送給 A 可以，送給自己不行
insert into public.reactions (room_id, sender_id, target_user_id, reaction_type)
  select id, auth.uid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'cheer' from public.rooms;
select pg_temp.expect_error($$insert into public.reactions (room_id, sender_id, target_user_id, reaction_type) select id, auth.uid(), auth.uid(), 'cheer' from public.rooms$$, '替自己加油');
-- 不能以 A 的名義寫動態
select pg_temp.expect_error($$insert into public.activity_logs (room_id, user_id, activity_type) select id, 'aaaaaaaa-0000-0000-0000-000000000001', 'milestone' from public.rooms$$, '冒名動態');
-- 不能結束旅程
select pg_temp.expect_error($$select public.end_journey((select id from public.rooms))$$, '一般成員結束旅程');
reset role;

-- ── 8. 外人 C：不同房間的資料不能互相讀取
select pg_temp.login(:C);
set role authenticated;
do $$ begin
  assert (select count(*) from public.rooms) = 0, 'C 看不到房間';
  assert (select count(*) from public.task_records) = 0, 'C 看不到紀錄';
  assert (select count(*) from public.journal_entries) = 0, 'C 看不到日誌';
  assert (select count(*) from public.activity_logs) = 0, 'C 看不到動態';
  assert (select count(*) from public.task_sessions) = 0, 'C 看不到計時狀態';
  assert (select count(*) from public.room_progress_all) = 0, 'C 看不到進度';
  assert (select count(*) from public.profiles) = 1, 'C 只看得到自己';
end $$;
select pg_temp.expect_error($$insert into public.task_records (room_id, task_id, user_id, value, record_date, record_source)
  values ((select v::uuid from pg_temp.ctx where k = 'room'), (select v::uuid from pg_temp.ctx where k = 'task'), auth.uid(), 10, current_date, 'manual')$$, '外人寫紀錄');
select pg_temp.expect_error($$select public.start_timer((select v::uuid from pg_temp.ctx where k = 'task'))$$, '外人開始計時');
-- C 自己的房間，A／B 也看不到
select public.create_room(jsonb_build_object('name', 'C 的房間', 'mission', 'x', 'motivation', 'y',
  'startDate', current_date, 'endDate', current_date + 6, 'goalType', 'count', 'goalUnit', '次', 'goalTarget', 7));
reset role;
select pg_temp.login(:A);
set role authenticated;
do $$ begin assert (select count(*) from public.rooms) = 1, 'A 看不到 C 的房間'; end $$;

-- ── 9. 匿名（未登入）什麼都讀不到
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role anon;
do $$ begin assert (select count(*) from public.rooms) = 0, '未登入看不到房間'; end $$;
select pg_temp.expect_error($$select public.join_room('ABCDEF')$$, '未登入加入房間');
reset role;

-- ── 10. 旅程結束：只能檢視，不能再新增紀錄，也不能重新打開
select pg_temp.login(:A);
set role authenticated;
select public.end_journey((select v::uuid from pg_temp.ctx where k = 'room'));
select pg_temp.expect_error($$insert into public.task_records (room_id, task_id, user_id, value, record_date, record_source)
  select room_id, id, auth.uid(), 10, current_date, 'manual' from public.tasks where title = '每日讀經'$$, '結束後新增紀錄');
select pg_temp.expect_error($$update public.rooms set status = 'active' where id = (select v::uuid from pg_temp.ctx where k = 'room')$$, '重新打開旅程');
select pg_temp.expect_error($$select public.start_timer((select v::uuid from pg_temp.ctx where k = 'task'))$$, '結束後計時');
do $$ begin
  assert (select status from public.rooms where id = (select v::uuid from pg_temp.ctx where k = 'room')) = 'ended', '旅程已結束';
  assert (select count(*) from public.task_records) = 3, '結束後紀錄仍保留可回顧';
end $$;
reset role;

-- ── 11. 補強（20261201010000_hardening）
select pg_temp.login(:B);
set role authenticated;
select pg_temp.expect_error($$insert into public.activity_logs (room_id, user_id, activity_type) select id, auth.uid(), 'journey_ended' from public.rooms limit 1$$, '前端偽造結束旅程動態');
insert into public.activity_logs (room_id, user_id, activity_type, created_at)
  select id, auth.uid(), 'rest_day', now() - interval '30 days' from public.rooms limit 1;
do $$ begin
  assert (select max(created_at) > now() - interval '1 minute' from public.activity_logs where activity_type = 'rest_day'), '建立時間由伺服器決定';
end $$;
select pg_temp.expect_error($$update public.rooms set status = 'ended'$$, 'B 直接改狀態');
reset role;
select pg_temp.login(:C);
set role authenticated;
do $$
declare r uuid;
begin
  r := public.create_room(jsonb_build_object('name', '里程碑房', 'mission', 'x', 'motivation', 'y',
    'startDate', current_date, 'endDate', current_date + 6, 'goalType', 'checklist', 'goalUnit', '個里程碑', 'goalTarget', 0,
    'tasks', jsonb_build_array(jsonb_build_object('title', '里程碑', 'trackingType', 'checklist', 'countsTowardRoom', true,
      'checklist', jsonb_build_array('一', '二', '三')))));
  assert (select goal_target from public.rooms where id = r) = 3, 'checklist 房間目標＝里程碑數';
end $$;
-- 管理員也不能直接改狀態（要走 end_journey）
select pg_temp.expect_error($$update public.rooms set status = 'ended' where name = '里程碑房'$$, '管理員直接改狀態');
reset role;

-- ── 12. v3：個人任務、聊天、敲提醒、通知、目標模式、達標結束
select pg_temp.login(:A);
set role authenticated;
insert into pg_temp.ctx values ('room2', public.create_room(jsonb_build_object(
  'name', '每人目標房', 'mission', '每人 100 分', 'motivation', 'x', 'goalMode', 'per_member',
  'startDate', current_date, 'endDate', null, 'endsOnGoal', true,
  'goalType', 'time', 'goalUnit', '分鐘', 'goalTarget', 50,
  'tasks', jsonb_build_array(jsonb_build_object('title', '讀書', 'trackingType', 'time', 'targetValue', 30, 'countsTowardRoom', true)))
)::text);
insert into pg_temp.ctx select 'code2', invite_code from public.rooms where name = '每人目標房';
insert into pg_temp.ctx select 'task2', id::text from public.tasks where title = '讀書';
do $$ begin
  assert (select end_date is null from public.rooms where name = '每人目標房'), '不設期限';
  assert (select target from public.room_progress_all where room_id = (select v::uuid from pg_temp.ctx where k = 'room2')) = 50, '每人 50 × 1 人';
end $$;
reset role;
select pg_temp.login(:B);
set role authenticated;
select public.join_room((select v from pg_temp.ctx where k = 'code2'));
do $$ begin
  assert (select target from public.room_progress_all where room_id = (select v::uuid from pg_temp.ctx where k = 'room2')) = 100, '每人 50 × 2 人';
end $$;
-- 成員可以加自己的個人任務，不能加共同任務、不能改共同任務
insert into public.tasks (room_id, title, tracking_type, target_value, unit, created_by, owner_id)
  values ((select v::uuid from pg_temp.ctx where k = 'room2'), '我的單字', 'quantity', 20, '個', auth.uid(), auth.uid());
select pg_temp.expect_error($$insert into public.tasks (room_id, title, tracking_type, created_by) values ((select v::uuid from pg_temp.ctx where k = 'room2'), '偷加共同', 'free', auth.uid())$$, '成員加共同任務');
select pg_temp.expect_error($$insert into public.tasks (room_id, title, tracking_type, created_by, owner_id, counts_toward_room) values ((select v::uuid from pg_temp.ctx where k = 'room2'), '個人推船', 'time', auth.uid(), auth.uid(), true)$$, '個人任務推動共同進度');
do $$
declare n int;
begin
  update public.tasks set title = '改名' where title = '讀書';
  get diagnostics n = row_count;
  assert n = 0, '成員不能改共同任務';
  update public.tasks set target_value = 30 where title = '我的單字';
  get diagnostics n = row_count;
  assert n = 1, '成員可以改自己的個人任務';
end $$;
-- 聊天
insert into public.messages (room_id, user_id, content) values ((select v::uuid from pg_temp.ctx where k = 'room2'), auth.uid(), '大家加油');
select pg_temp.expect_error($$insert into public.messages (room_id, user_id, content) values ((select v::uuid from pg_temp.ctx where k = 'room2'), 'aaaaaaaa-0000-0000-0000-000000000001', '冒名')$$, '冒名聊天');
-- 敲提醒（A 設定同一個人 10 分鐘只能敲一次）
reset role;
update public.profiles set nudge_gap_seconds = 600 where id = 'aaaaaaaa-0000-0000-0000-000000000001';
set role authenticated;
insert into public.notifications (room_id, sender_id, target_user_id, kind, body)
  values ((select v::uuid from pg_temp.ctx where k = 'room2'), auth.uid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'nudge', '該讀書囉');
select pg_temp.expect_error($$insert into public.notifications (room_id, sender_id, target_user_id, kind, body) values ((select v::uuid from pg_temp.ctx where k = 'room2'), auth.uid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'nudge', '再敲')$$, '對方設定的間隔內重複敲');
select pg_temp.expect_error($$insert into public.notifications (room_id, sender_id, target_user_id, kind, body) values ((select v::uuid from pg_temp.ctx where k = 'room2'), auth.uid(), 'aaaaaaaa-0000-0000-0000-000000000001', 'chat', '偽造')$$, '偽造系統通知');
-- B 開始計時 → A 收到「開始」通知
select public.start_timer((select v::uuid from pg_temp.ctx where k = 'task2'));
select public.cancel_timer();
reset role;
select pg_temp.login(:A);
set role authenticated;
do $$ begin
  assert (select count(*) from public.notifications where target_user_id = auth.uid() and kind = 'nudge') = 1, 'A 收到敲提醒';
  assert (select count(*) from public.notifications where target_user_id = auth.uid() and kind = 'chat') = 1, 'A 收到聊天通知';
  assert (select count(*) from public.notifications where target_user_id = auth.uid() and kind = 'started') = 1, 'A 收到開始通知';
  assert (select count(*) from public.messages) = 1, 'A 看得到聊天';
end $$;
-- A 關掉聊天通知
update public.room_members set notify_prefs = '{"started": true, "done": true, "chat": false}' where user_id = auth.uid() and room_id = (select v::uuid from pg_temp.ctx where k = 'room2');
update public.notifications set read_at = now() where target_user_id = auth.uid();
-- 達標自動結束：兩人合計 100 分鐘
insert into public.task_records (room_id, task_id, user_id, value, record_date, record_source)
  values ((select v::uuid from pg_temp.ctx where k = 'room2'), (select v::uuid from pg_temp.ctx where k = 'task2'), auth.uid(), 60, current_date, 'manual');
reset role;
select pg_temp.login(:B);
set role authenticated;
insert into public.messages (room_id, user_id, content) values ((select v::uuid from pg_temp.ctx where k = 'room2'), auth.uid(), '第二則');
insert into public.task_records (room_id, task_id, user_id, value, record_date, record_source)
  values ((select v::uuid from pg_temp.ctx where k = 'room2'), (select v::uuid from pg_temp.ctx where k = 'task2'), auth.uid(), 40, current_date, 'manual');
do $$ begin
  assert (select status from public.rooms where name = '每人目標房') = 'ended', '達標自動結束';
  assert (select count(*) from public.notifications where kind = 'nudge' and sender_id = auth.uid()) = 1, '寄件人看得到自己敲的';
end $$;
reset role;
select pg_temp.login(:A);
set role authenticated;
do $$ begin
  assert (select count(*) from public.notifications where target_user_id = auth.uid() and kind = 'chat') = 1, '關掉聊天通知後不再收到';
  assert (select count(*) from public.notifications where target_user_id = auth.uid() and read_at is null) = 0, '已讀';
end $$;
reset role;
-- 外人看不到聊天與通知
select pg_temp.login(:C);
set role authenticated;
do $$ begin
  assert (select count(*) from public.messages) = 0, 'C 看不到聊天';
  assert (select count(*) from public.notifications) = 0, 'C 看不到通知';
end $$;
reset role;

-- ── 13. v4：@提及、個人資料
select pg_temp.login(:A);
set role authenticated;
update public.profiles set bio = '一起加油', avatar_tone = 'leaf' where id = auth.uid();
do $$
declare n int;
begin
  update public.profiles set display_name = '駭客' where id <> auth.uid();
  get diagnostics n = row_count;
  assert n = 0, '不能改別人的個人資料';
end $$;
reset role;
-- A 已關掉聊天通知（第 12 節）；B 在房間 room2 @小明（A 的名字）
select pg_temp.login(:B);
set role authenticated;
do $$
declare before int;
begin
  -- 房間已結束，但聊天仍可發
  insert into public.messages (room_id, user_id, content) values ((select v::uuid from pg_temp.ctx where k = 'room2'), auth.uid(), '@小明 明天一起讀');
end $$;
reset role;
select pg_temp.login(:A);
set role authenticated;
do $$ begin
  assert (select count(*) from public.notifications where target_user_id = auth.uid() and kind = 'chat' and body like '%提到你%') = 1, '被 @ 一定收到通知';
end $$;
reset role;

-- ── 14. v5：每日清單、提醒、貼文互動
select pg_temp.login(:C);
set role authenticated;
do $$
declare r uuid; t uuid; i uuid;
begin
  select id into r from public.rooms where name = 'C 的房間';
  insert into public.tasks (room_id, title, tracking_type, created_by, schedule_days) values (r, '今日讀經', 'checklist', auth.uid(), '{1,2,3,4,5}') returning id into t;
  insert into public.checklist_items (room_id, task_id, title, is_daily) values (r, t, '讀經文', true) returning id into i;
  insert into public.checklist_checks (room_id, item_id, user_id, check_date) values (r, i, auth.uid(), current_date);
  insert into public.checklist_checks (room_id, item_id, user_id, check_date) values (r, i, auth.uid(), current_date - 1);
  assert (select count(*) from public.checklist_checks) = 2, '每日清單可分天勾';
  update public.room_members set reminder_time = '00:00', reminder_tz = 'UTC' where room_id = r and user_id = auth.uid();
  insert into public.journal_entries (room_id, user_id, entry_date, content, visibility, photo, task_id) values (r, auth.uid(), current_date, '私人備註', 'private', 'sb:x/y/z.jpg', t);
  insert into public.post_likes (room_id, user_id, target_kind, target_id) values (r, auth.uid(), 'journal', gen_random_uuid());
  insert into public.post_comments (room_id, user_id, target_kind, target_id, content) values (r, auth.uid(), 'journal', gen_random_uuid(), '加油');
end $$;
reset role;
select pg_temp.login(:A);
set role authenticated;
do $$ begin
  assert (select count(*) from public.checklist_checks) = 0, 'A 看不到 C 房間的勾選';
  assert (select count(*) from public.post_comments) = 0, 'A 看不到 C 房間的留言';
end $$;
reset role;
-- 提醒：C 設 00:00 UTC，現在時間落在 30 分鐘窗內才會寄；直接把提醒時間設成「現在」
update public.room_members set reminder_time = (now() at time zone 'UTC')::time, reminder_tz = 'UTC' where reminder_time is not null;
delete from public.task_records where user_id = 'cccccccc-0000-0000-0000-000000000003' and record_date = (now() at time zone 'UTC')::date;
do $$ begin
  assert public.send_daily_reminders() = 1, '提醒時間到、今天沒紀錄 → 寄一則';
  assert public.send_daily_reminders() = 0, '同一天不重複寄';
  assert (select count(*) from public.notifications where target_user_id = 'cccccccc-0000-0000-0000-000000000003' and sender_id is null and kind = 'nudge') = 1, '系統提醒';
end $$;

-- ── 15. v5 RPC：結束計時一起存備註、create_room 帶排程與每日清單
select pg_temp.login(:C);
set role authenticated;
do $$
declare r uuid; t uuid;
begin
  select id into r from public.rooms where name = 'C 的房間';
  insert into public.tasks (room_id, title, tracking_type, target_value, unit, created_by) values (r, '專注', 'time', 30, '分鐘', auth.uid()) returning id into t;
  perform public.start_timer(t);
end $$;
reset role;
update public.task_sessions set accumulated_seconds = 600, status = 'paused', resumed_at = null where user_id = 'cccccccc-0000-0000-0000-000000000003';
set role authenticated;
do $$
declare rid uuid := gen_random_uuid(); mins numeric; nr uuid;
begin
  mins := public.finish_timer_v2(rid, 'UTC', '讀完一章', null);
  assert mins = 10, '10 分鐘';
  assert (select note from public.task_records where id = rid) = '讀完一章', '紀錄 id 與備註由前端給';
  nr := public.create_room(jsonb_build_object('name', '排程房', 'mission', 'm', 'motivation', 'x', 'startDate', current_date::text,
    'goalMode', 'none', 'goalType', 'count', 'goalUnit', '次', 'goalTarget', 1,
    'tasks', jsonb_build_array(
      jsonb_build_object('title', '運動', 'trackingType', 'quantity', 'targetValue', 1, 'unit', '次', 'timesPerWeek', 3, 'simpleCheck', true),
      jsonb_build_object('title', '平日讀書', 'trackingType', 'checklist', 'scheduleDays', jsonb_build_array(1,2,3,4,5), 'checklist', jsonb_build_array('單字', '閱讀'), 'checklistDaily', true))));
  assert (select times_per_week from public.tasks where room_id = nr and title = '運動') = 3, '一週 N 天';
  assert (select simple_check from public.tasks where room_id = nr and title = '運動'), '打勾型';
  assert (select schedule_days from public.tasks where room_id = nr and title = '平日讀書') = '{1,2,3,4,5}', '平日';
  assert (select bool_and(is_daily) from public.checklist_items where room_id = nr), '每日清單';
end $$;
reset role;

-- ── 16. v6：公開房間申請加入、房主核可；小測驗答案作答後才看得到
reset role;
update public.rooms set visibility = 'public' where name = 'C 的房間';
select pg_temp.login(:A);
set role authenticated;
do $$
declare r uuid;
begin
  assert (select count(*) from public.list_public_rooms()) >= 1, 'A 看得到公開房間';
  select id into r from public.list_public_rooms() where name = 'C 的房間';
  assert (select my_status from public.list_public_rooms() where id = r) is null, '還沒申請';
  perform public.request_join(r, '我也想一起');
  assert (select my_status from public.list_public_rooms() where id = r) = 'pending', '申請中';
  begin
    perform public.decide_join_request((select id from public.join_requests where room_id = r), true);
    assert false, '不是房主不能核可';
  exception when raise_exception then null;
  end;
end $$;
reset role;
select pg_temp.login(:C);
set role authenticated;
do $$
declare r uuid; jr uuid; qz uuid := gen_random_uuid(); q1 uuid := gen_random_uuid();
begin
  select id into r from public.rooms where name = 'C 的房間';
  select id into jr from public.join_requests where room_id = r and status = 'pending';
  assert (select count(*) from public.profiles where display_name = '小明') = 1, '房主看得到申請人名字';
  assert (select count(*) from public.notifications where topic = 'join_request' and target_user_id = auth.uid()) = 1, '房主收到申請通知';
  perform public.decide_join_request(jr, true);
  perform public.create_quiz(jsonb_build_object('id', qz, 'roomId', r, 'title', '第一週回顧', 'questions', jsonb_build_array(
    jsonb_build_object('id', q1, 'kind', 'choice', 'prompt', '彼得走在水面上後來怎麼了？', 'options', jsonb_build_array('沉下去', '飛起來'), 'correctIndex', 0),
    jsonb_build_object('kind', 'text', 'prompt', '這週最大的收穫？'))));
  assert (select count(*) from public.quiz_keys) = 1, '房主看得到答案';
end $$;
reset role;
select pg_temp.login(:A);
set role authenticated;
do $$
declare r uuid; qz uuid; q1 uuid;
begin
  select id into r from public.rooms where name = 'C 的房間';
  assert r is not null, '核可後 A 是成員';
  assert (select count(*) from public.notifications where topic = 'join_approved' and target_user_id = auth.uid()) = 1, '通過通知';
  assert (select count(*) from public.notifications where topic = 'quiz' and target_user_id = auth.uid()) = 1, '出題通知';
  select id into qz from public.quizzes where room_id = r;
  select id into q1 from public.quiz_questions where quiz_id = qz and kind = 'choice';
  assert (select count(*) from public.quiz_keys) = 0, '作答前看不到答案';
  insert into public.quiz_answers (quiz_id, question_id, room_id, user_id, choice) values (qz, q1, r, auth.uid(), 0);
  assert (select correct_index from public.quiz_keys where question_id = q1) = 0, '作答後看得到答案';
  begin
    insert into public.quiz_answers (quiz_id, question_id, room_id, user_id, choice) values (qz, q1, r, auth.uid(), 1);
    assert false, '同一題只能答一次';
  exception when unique_violation then null;
  end;
end $$;
reset role;

-- ── 17. v7：計畫日期、封存、房主刪房
select pg_temp.login(:A);
set role authenticated;
do $$
declare r uuid;
begin
  select id into r from public.rooms where name = 'C 的房間';
  update public.room_members set archived_at = now() where room_id = r and user_id = auth.uid();
  assert (select archived_at is not null from public.room_members where room_id = r and user_id = auth.uid()), '可以封存自己的';
  delete from public.rooms where id = r;
  assert (select count(*) from public.rooms where id = r) = 1, '不是房主不能刪房';
end $$;
reset role;
select pg_temp.login(:C);
set role authenticated;
do $$
declare r uuid;
begin
  select id into r from public.rooms where name = 'C 的房間';
  delete from public.rooms where id = r;
  assert (select count(*) from public.rooms where id = r) = 0, '房主可以刪房';
end $$;
reset role;
select 'all ok' as done;

-- ── 18. v8：出發照、抵達照、表情回應
select pg_temp.login(:A);
set role authenticated;
do $$
declare t uuid; rid uuid := gen_random_uuid();
begin
  perform public.create_room(jsonb_build_object('name', '快門房', 'mission', 'm', 'motivation', 'x', 'startDate', current_date::text,
    'goalMode', 'none', 'goalType', 'time', 'goalUnit', '分鐘', 'goalTarget', 1,
    'tasks', jsonb_build_array(jsonb_build_object('title', '專注', 'trackingType', 'time', 'targetValue', 30))));
  select k.id into t from public.tasks k join public.rooms r on r.id = k.room_id where r.name = '快門房';
  perform public.start_timer_v2(t, 'x/a/start.jpg', '出發！');
  assert (select start_note from public.task_sessions where user_id = auth.uid()) = '出發！', '出發備註';
end $$;
reset role;
update public.task_sessions set accumulated_seconds = 300, status = 'paused', resumed_at = null where user_id = 'aaaaaaaa-0000-0000-0000-000000000001';
select pg_temp.login(:A);
set role authenticated;
do $$
declare rid uuid := gen_random_uuid();
begin
  assert public.finish_timer_v3(rid, 'UTC', '抵達', 'x/a/end.jpg') = 5, '5 分鐘';
  assert (select start_photo from public.task_records where id = rid) = 'x/a/start.jpg', '出發照跟著紀錄';
  assert (select photo from public.task_records where id = rid) = 'x/a/end.jpg', '抵達照';
end $$;
reset role;
select 'v8 ok';

-- ── 19. v10：不接受敲一下、只在某一天的任務
reset role;
update public.profiles set nudge_gap_seconds = -1 where id = 'aaaaaaaa-0000-0000-0000-000000000001';
update public.profiles set nudge_gap_seconds = 0 where id = 'cccccccc-0000-0000-0000-000000000003';
select pg_temp.login(:A);
set role authenticated;
do $$
declare r uuid := (select id from public.rooms where name = '快門房');
begin
  insert into public.tasks (room_id, title, tracking_type, target_value, unit, created_by, only_date)
    values (r, '12/31 跨年寫回顧', 'quantity', 1, '次', auth.uid(), '2026-12-31');
  assert (select only_date from public.tasks where title = '12/31 跨年寫回顧') = '2026-12-31', '只在某一天';
end $$;
reset role;
select 'v10 ok';

-- ── 20. v11：私人小任務別人看不到
select pg_temp.login(:A);
set role authenticated;
do $$
declare r uuid := (select id from public.rooms where name = '快門房');
begin
  insert into public.tasks (room_id, title, tracking_type, target_value, unit, created_by, owner_id, is_private)
    values (r, '私人日記', 'quantity', 1, '次', auth.uid(), auth.uid(), true);
  insert into public.task_records (room_id, task_id, user_id, value, record_date, record_source)
    values (r, (select id from public.tasks where title = '私人日記'), auth.uid(), 1, current_date, 'input');
  assert (select count(*) from public.tasks where title = '私人日記') = 1, '自己看得到';
end $$;
reset role;
-- 讓 C 加入快門房，確認看不到 A 的私人任務
insert into public.room_members (room_id, user_id, role) select id, 'cccccccc-0000-0000-0000-000000000003', 'member' from public.rooms where name = '快門房';
select pg_temp.login(:C);
set role authenticated;
do $$ begin
  assert (select count(*) from public.tasks where title = '私人日記') = 0, '別人看不到私人任務';
  assert (select count(*) from public.task_records r join public.rooms m on m.id = r.room_id where m.name = '快門房' and r.value = 1 and r.user_id = 'aaaaaaaa-0000-0000-0000-000000000001') = 0, '別人看不到私人紀錄';
  assert (select count(*) from public.tasks t join public.rooms m on m.id = t.room_id where m.name = '快門房') >= 1, '公開任務照樣看得到';
end $$;
reset role;
select 'v11 ok';

-- ── 21. QA 12/9：退出房間會清掉在那裡的計時；備註超過 500 字不會整筆失敗；讀取政策改用「我的房間陣列」後語意不變
select pg_temp.login(:C);
set role authenticated;
do $$
declare t uuid := (select k.id from public.tasks k join public.rooms r on r.id = k.room_id where r.name = '快門房' and k.title = '專注');
begin
  perform public.start_timer_v2(t, null, '');
  assert (select count(*) from public.task_sessions where user_id = auth.uid()) = 1, 'C 在快門房計時中';
  -- 讀取政策：C 看得到快門房的成員、公開任務、A 的個人資料；看不到私人任務的清單／目標
  assert (select count(*) from public.room_members m join public.rooms r on r.id = m.room_id where r.name = '快門房') = 2, '看得到同房成員';
  assert (select count(*) from public.profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001') = 1, '看得到同房的人';
  delete from public.room_members where user_id = auth.uid() and room_id = (select room_id from public.tasks where id = t);
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.task_sessions where user_id = 'cccccccc-0000-0000-0000-000000000003') = 0, '退出房間後計時一起清掉';
end $$;
select pg_temp.login(:C);
set role authenticated;
do $$ begin
  assert (select count(*) from public.rooms where name = '快門房') = 0, '退出後看不到房間';
  assert (select count(*) from public.task_sessions) = 0, '退出後看不到房間的計時';
end $$;
reset role;
select pg_temp.login(:A);
set role authenticated;
do $$
declare t uuid := (select k.id from public.tasks k join public.rooms r on r.id = k.room_id where r.name = '快門房' and k.title = '專注');
  rid uuid := gen_random_uuid();
begin
  perform public.start_timer_v2(t, null, '');
end $$;
reset role;
update public.task_sessions set accumulated_seconds = 120, status = 'paused', resumed_at = null where user_id = 'aaaaaaaa-0000-0000-0000-000000000001';
select pg_temp.login(:A);
set role authenticated;
do $$
declare rid uuid := gen_random_uuid();
begin
  assert public.finish_timer_v3(rid, 'Asia/Taipei', repeat('長', 800), null) = 2, '2 分鐘';
  assert (select char_length(note) from public.task_records where id = rid) = 500, '備註截到 500 字';
  insert into public.tasks (room_id, title, tracking_type, target_value, unit, created_by, owner_id)
    values ((select id from public.rooms where name = '快門房'), '搬家測試', 'quantity', 1, '次', auth.uid(), auth.uid());
end $$;
reset role;
-- B 自己開一間 A 不在的房間
select pg_temp.login(:B);
set role authenticated;
insert into pg_temp.ctx values ('broom', public.create_room(jsonb_build_object('name', 'B 的房間', 'mission', 'm', 'motivation', 'x',
  'startDate', current_date::text, 'goalMode', 'none', 'goalType', 'time', 'goalUnit', '分鐘', 'goalTarget', 1))::text);
reset role;
select pg_temp.login(:A);
set role authenticated;
do $$ begin
  -- 個人任務不能搬到自己不在的房間（政策擋下 → 0 筆或錯誤都算擋住）
  begin
    update public.tasks set room_id = (select v::uuid from pg_temp.ctx where k = 'broom') where title = '搬家測試';
  exception when others then null;
  end;
  assert (select count(*) from public.tasks where title = '搬家測試' and room_id = (select id from public.rooms where name = '快門房')) = 1, '個人任務不能搬到別人的房間';
end $$;
reset role;
select 'qa 12/9 ok';

-- ── 21. v12：方案限制
select pg_temp.login(:A);
set role authenticated;
select pg_temp.expect_error($$update public.profiles set plan = 'plus' where id = auth.uid()$$, '不能自己升級');
do $$
declare i int;
begin
  -- 免費版：同時進行中最多 5 個
  for i in 1..10 loop
    begin
      perform public.create_room(jsonb_build_object('name', '上限測試' || i, 'mission', 'm', 'motivation', 'x', 'startDate', current_date::text,
        'goalMode', 'none', 'goalType', 'count', 'goalUnit', '次', 'goalTarget', 1));
    exception when raise_exception then exit;
    end;
  end loop;
  assert (select count(*) from public.room_members m join public.rooms r on r.id = m.room_id
          where m.user_id = auth.uid() and r.status = 'active') = 5, '免費版最多 5 個進行中的旅程';
end $$;
select pg_temp.expect_error($$select public.create_room(jsonb_build_object('name', '大房', 'mission', 'm', 'motivation', 'x', 'startDate', current_date::text, 'goalMode', 'none', 'goalType', 'count', 'goalUnit', '次', 'goalTarget', 1, 'memberLimit', 20))$$, '免費版人數上限');
reset role;
update public.profiles set plan = 'plus' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select pg_temp.login(:A);
set role authenticated;
do $$ begin
  perform public.create_room(jsonb_build_object('name', 'Plus 大房', 'mission', 'm', 'motivation', 'x', 'startDate', current_date::text,
    'goalMode', 'none', 'goalType', 'count', 'goalUnit', '次', 'goalTarget', 1, 'memberLimit', 30));
  update public.rooms set theme = 'aurora' where name = 'Plus 大房';
  assert (select theme from public.rooms where name = 'Plus 大房') = 'aurora', 'Plus 可以用特別主題';
end $$;
reset role;
select 'v12 ok';

-- ── 22. v14：封鎖、檢舉、意見回饋、時區、相框、刪除帳號
-- D 開房、E 和 F 加入（直接寫入成員，不經過邀請碼）
\set D '''dddddddd-0000-0000-0000-000000000004'''
\set E '''eeeeeeee-0000-0000-0000-000000000005'''
\set F '''ffffffff-0000-0000-0000-000000000006'''
insert into auth.users (id, email, raw_user_meta_data) values
  (:D, 'd@example.com', '{"display_name":"小丁"}'),
  (:E, 'e@example.com', '{"display_name":"小易"}'),
  (:F, 'f@example.com', '{"display_name":"小方"}');
select pg_temp.login(:D);
set role authenticated;
insert into pg_temp.ctx values ('droom', public.create_room(jsonb_build_object('name', 'D 的房間', 'mission', '一起早起', 'motivation', 'x',
  'startDate', current_date::text, 'goalMode', 'none', 'goalType', 'time', 'goalUnit', '分鐘', 'goalTarget', 1,
  'tasks', jsonb_build_array(jsonb_build_object('title', '早起', 'trackingType', 'quantity', 'targetValue', 1, 'unit', '次'))))::text);
insert into pg_temp.ctx values ('droom2', public.create_room(jsonb_build_object('name', 'D 的第二間', 'mission', 'm', 'motivation', 'x',
  'startDate', current_date::text, 'goalMode', 'none', 'goalType', 'time', 'goalUnit', '分鐘', 'goalTarget', 1))::text);
insert into pg_temp.ctx values ('dsolo', public.create_room(jsonb_build_object('name', 'D 自己的', 'mission', 'm', 'motivation', 'x',
  'startDate', current_date::text, 'goalMode', 'none', 'goalType', 'time', 'goalUnit', '分鐘', 'goalTarget', 1))::text);
reset role;
insert into public.room_members (room_id, user_id, role, joined_at)
  select v::uuid, 'eeeeeeee-0000-0000-0000-000000000005', 'member', now() - interval '2 days' from pg_temp.ctx where k = 'droom';
insert into public.room_members (room_id, user_id, role, joined_at)
  select v::uuid, 'ffffffff-0000-0000-0000-000000000006', 'member', now() - interval '1 day' from pg_temp.ctx where k = 'droom';
insert into public.room_members (room_id, user_id, role)
  select v::uuid, 'ffffffff-0000-0000-0000-000000000006', 'member' from pg_temp.ctx where k = 'droom2';

-- 封鎖：E 封鎖 D
select pg_temp.login(:E);
set role authenticated;
insert into public.blocks (blocked_id) values ('dddddddd-0000-0000-0000-000000000004');
select pg_temp.expect_error($$insert into public.blocks (blocker_id, blocked_id) values ('dddddddd-0000-0000-0000-000000000004', 'ffffffff-0000-0000-0000-000000000006')$$, '不能替別人封鎖');
select pg_temp.expect_error($$insert into public.blocks (blocked_id) values (auth.uid())$$, '不能封鎖自己');
do $$ begin
  assert (select count(*) from public.blocks) = 1, 'E 看得到自己的封鎖';
  assert 'dddddddd-0000-0000-0000-000000000004'::uuid = any (public.hidden_user_ids()), 'E 的隱藏名單有 D';
end $$;
-- E 封鎖了 D：E 不能敲 D
select pg_temp.expect_error($$insert into public.notifications (room_id, sender_id, target_user_id, kind, body)
  values ((select v::uuid from pg_temp.ctx where k = 'droom'), auth.uid(), 'dddddddd-0000-0000-0000-000000000004', 'nudge', '嗨')$$, '封鎖的人不能敲');
reset role;
select pg_temp.login(:D);
set role authenticated;
do $$ begin
  assert (select count(*) from public.blocks) = 0, 'D 看不到別人的封鎖清單';
  assert 'eeeeeeee-0000-0000-0000-000000000005'::uuid = any (public.hidden_user_ids()), '雙向隱藏：D 也看不到 E 的內容';
end $$;
-- D 被 E 封鎖：D 不能敲 E；可以敲 F
select pg_temp.expect_error($$insert into public.notifications (room_id, sender_id, target_user_id, kind, body)
  values ((select v::uuid from pg_temp.ctx where k = 'droom'), auth.uid(), 'eeeeeeee-0000-0000-0000-000000000005', 'nudge', '嗨')$$, '被封鎖的人不能敲我');
insert into public.notifications (room_id, sender_id, target_user_id, kind, body)
  values ((select v::uuid from pg_temp.ctx where k = 'droom'), auth.uid(), 'ffffffff-0000-0000-0000-000000000006', 'nudge', '嗨');
reset role;
-- E 解除封鎖後就可以敲了
select pg_temp.login(:E);
set role authenticated;
delete from public.blocks where blocked_id = 'dddddddd-0000-0000-0000-000000000004';
insert into public.notifications (room_id, sender_id, target_user_id, kind, body)
  values ((select v::uuid from pg_temp.ctx where k = 'droom'), auth.uid(), 'dddddddd-0000-0000-0000-000000000004', 'nudge', '嗨');
-- 再封鎖一次（給刪帳號測試：封鎖紀錄要跟著刪掉）
insert into public.blocks (blocked_id) values ('dddddddd-0000-0000-0000-000000000004');

-- 檢舉：只能送自己的、只看得到自己的、不能自己改狀態
insert into public.reports (target_type, target_id, target_user_id, reason, note)
  values ('post', gen_random_uuid(), 'dddddddd-0000-0000-0000-000000000004', 'spam', '一直洗版');
select pg_temp.expect_error($$insert into public.reports (reporter_id, target_type, target_id, reason) values ('ffffffff-0000-0000-0000-000000000006', 'user', gen_random_uuid(), 'spam')$$, '不能替別人檢舉');
select pg_temp.expect_error($$insert into public.reports (target_type, target_id, reason, status) values ('user', gen_random_uuid(), 'spam', 'resolved')$$, '不能自己結案');
select pg_temp.expect_error($$insert into public.reports (target_type, target_id, reason) values ('user', gen_random_uuid(), 'boring')$$, '理由要在清單裡');
update public.reports set status = 'resolved';
do $$ begin
  assert (select count(*) from public.reports) = 1, 'E 看得到自己的檢舉';
end $$;
reset role;
do $$ begin
  assert (select status from public.reports) = 'open', '檢舉狀態只有後台能改';
end $$;
select pg_temp.login(:D);
set role authenticated;
do $$ begin
  assert (select count(*) from public.reports) = 0, '被檢舉的人看不到檢舉';
end $$;
reset role;

-- 意見回饋：只能送自己的、讀不到
select pg_temp.login(:E);
set role authenticated;
insert into public.feedback (kind, stars, message, app_version, platform) values ('rating', 5, '很喜歡', '0.1.0', 'web');
insert into public.feedback (kind, message) values ('bug', '相機打不開');
select pg_temp.expect_error($$insert into public.feedback (kind, message) values ('rating', '沒有星星')$$, '評分要有星星');
select pg_temp.expect_error($$insert into public.feedback (kind, stars) values ('rating', 6)$$, '星星 1–5');
select pg_temp.expect_error($$insert into public.feedback (kind, message) values ('feedback', '  ')$$, '回饋要有內容');
select pg_temp.expect_error($$insert into public.feedback (user_id, kind, stars) values ('ffffffff-0000-0000-0000-000000000006', 'rating', 1)$$, '不能替別人評分');
do $$ begin
  assert (select count(*) from public.feedback) = 0, '一般使用者讀不到回饋';
end $$;

-- 時區：要是認得的 IANA；新加入的房間提醒用我的時區
update public.profiles set timezone = 'Asia/Tokyo' where id = auth.uid();
select pg_temp.expect_error($$update public.profiles set timezone = 'Mars/Olympus' where id = auth.uid()$$, '不認得的時區');
-- 相框：免費版不能設、可以清掉
select pg_temp.expect_error($$update public.profiles set frame = 'polaroid' where id = auth.uid()$$, '免費版不能用相框');
update public.profiles set frame = null where id = auth.uid();
reset role;
insert into public.room_members (room_id, user_id, role)
  select v::uuid, 'eeeeeeee-0000-0000-0000-000000000005', 'member' from pg_temp.ctx where k = 'droom2';
do $$ begin
  assert (select reminder_tz from public.room_members m join public.rooms r on r.id = m.room_id
          where r.name = 'D 的第二間' and m.user_id = 'eeeeeeee-0000-0000-0000-000000000005') = 'Asia/Tokyo', '新房間的提醒時區用我的時區';
  assert (select reminder_tz from public.room_members m join public.rooms r on r.id = m.room_id
          where r.name = 'D 的第二間' and m.user_id = 'ffffffff-0000-0000-0000-000000000006') = 'Asia/Taipei', '沒設時區維持原本預設';
end $$;
-- Plus 可以設相框
select pg_temp.login(:A);
set role authenticated;
update public.profiles set frame = 'gold' where id = auth.uid();
do $$ begin
  assert (select frame from public.profiles where id = auth.uid()) = 'gold', 'Plus 可以設相框';
end $$;
reset role;

-- 刪除帳號：D 開了三間房（兩間有別人、一間只有自己）、個人任務、改過使命、出過題
select pg_temp.login(:D);
set role authenticated;
do $$
declare r uuid := (select v::uuid from pg_temp.ctx where k = 'droom');
begin
  insert into public.tasks (room_id, title, tracking_type, target_value, unit, created_by, owner_id)
    values (r, 'D 的個人任務', 'quantity', 1, '次', auth.uid(), auth.uid());
  insert into public.task_records (room_id, task_id, user_id, value, record_date, record_source)
    values (r, (select id from public.tasks where title = '早起'), auth.uid(), 1, current_date, 'input');
  update public.rooms set mission = '一起早起，六點前起床' where id = r;
end $$;
reset role;
insert into public.quizzes (room_id, title, created_by)
  select v::uuid, 'D 出的題', 'dddddddd-0000-0000-0000-000000000004' from pg_temp.ctx where k = 'droom';
-- 沒登入不能刪
select pg_temp.login(null);
set role authenticated;
select pg_temp.expect_error($$select public.delete_my_account()$$, '沒登入不能刪帳號');
reset role;
select pg_temp.login(:D);
set role authenticated;
select public.delete_my_account();
reset role;
do $$
declare
  d uuid := 'dddddddd-0000-0000-0000-000000000004';
  e uuid := 'eeeeeeee-0000-0000-0000-000000000005';
  r1 uuid := (select v::uuid from pg_temp.ctx where k = 'droom');
  r2 uuid := (select v::uuid from pg_temp.ctx where k = 'droom2');
begin
  assert (select count(*) from auth.users where id = d) = 0, '登入帳號刪掉了';
  assert (select count(*) from public.profiles where id = d) = 0, '個人資料刪掉了';
  assert (select count(*) from public.room_members where user_id = d) = 0, '成員資格刪掉了';
  assert (select count(*) from public.task_records where user_id = d) = 0, '紀錄刪掉了';
  assert (select count(*) from public.blocks where blocked_id = d or blocker_id = d) = 0, '封鎖紀錄刪掉了';
  assert (select count(*) from public.notifications where sender_id = d or target_user_id = d) = 0, '通知刪掉了';
  assert (select count(*) from public.tasks where title = 'D 的個人任務') = 0, '個人任務刪掉了';
  assert (select count(*) from public.rooms where name = 'D 自己的') = 0, '只有自己的房間刪掉了';
  assert (select created_by from public.rooms where id = r1) = e, '房間交給最早加入的 E';
  assert (select role from public.room_members where room_id = r1 and user_id = e) = 'admin', 'E 升為管理員';
  assert (select count(*) from public.room_members where room_id = r1) = 2, 'E 和 F 還在房間裡';
  assert (select created_by from public.tasks where title = '早起') = e, '房間任務改掛在新房主';
  assert (select created_by from public.quizzes where title = 'D 出的題') = e, '小測驗改掛在新房主';
  assert (select count(*) from public.mission_revisions where edited_by = d) = 0, 'D 的修改紀錄刪掉了';
  assert (select created_by from public.rooms where id = r2) in ('eeeeeeee-0000-0000-0000-000000000005', 'ffffffff-0000-0000-0000-000000000006'), '第二間也交出去了';
  assert (select count(*) from public.reports where target_user_id is null) = 1, '檢舉紀錄保留，作者欄位清空';
end $$;
select 'v14 ok';

-- ── 23. v15：start_timer_v3（前端 id、重送安全、離線開始時間夾在 12 小時內）
delete from public.task_sessions where user_id = 'aaaaaaaa-0000-0000-0000-000000000001';
select pg_temp.login(:A);
set role authenticated;
do $$
declare t uuid := (select k.id from public.tasks k join public.rooms r on r.id = k.room_id where r.name = '快門房' and k.title = '專注');
  sid uuid := 'abababab-0000-0000-0000-0000000000a1';
  s public.task_sessions;
begin
  s := public.start_timer_v3(sid, t, null, '離線出發', now() - interval '20 minutes');
  assert s.id = sid, '用前端的 id';
  assert s.start_time < now() - interval '19 minutes', '開始時間用離線按快門的時間';
  s := public.start_timer_v3(sid, t, null, '離線出發', now());
  assert s.id = sid, '重送同一個 id 不報錯、回傳原本那筆';
  assert (select count(*) from public.task_sessions where user_id = auth.uid()) = 1, '只有一筆計時';
end $$;
reset role;
delete from public.task_sessions where user_id = 'aaaaaaaa-0000-0000-0000-000000000001';
select pg_temp.login(:A);
set role authenticated;
do $$
declare t uuid := (select k.id from public.tasks k join public.rooms r on r.id = k.room_id where r.name = '快門房' and k.title = '專注');
  s public.task_sessions;
begin
  s := public.start_timer_v3(gen_random_uuid(), t, null, '', now() - interval '3 days');
  assert s.start_time >= now() - interval '12 hours 1 minute', '太久以前的時間夾到 12 小時';
end $$;
reset role;
delete from public.task_sessions where user_id = 'aaaaaaaa-0000-0000-0000-000000000001';
select pg_temp.login(:A);
set role authenticated;
do $$
declare t uuid := (select k.id from public.tasks k join public.rooms r on r.id = k.room_id where r.name = '快門房' and k.title = '專注');
  s public.task_sessions;
begin
  s := public.start_timer_v3(gen_random_uuid(), t, null, '', now() - interval '30 minutes');
  s := public.pause_timer_v2(now() - interval '20 minutes');
  assert s.status = 'paused' and s.accumulated_seconds between 595 and 605, '離線暫停：算到按下暫停的那一刻（10 分鐘）';
  s := public.resume_timer_v2(now() - interval '5 minutes');
  assert s.status = 'running' and s.resumed_at < now() - interval '4 minutes', '離線繼續：從按下繼續的時間算';
  s := public.pause_timer_v2(now() - interval '2 hours');
  assert s.accumulated_seconds between 595 and 605, '暫停時間早於繼續時間 → 夾住，不會變負';
end $$;
reset role;
delete from public.task_sessions where user_id = 'aaaaaaaa-0000-0000-0000-000000000001';
select 'v15 ok';

-- ── 24. M3：原生推播 token、「朋友剛拍了」
-- 新房間：A 建、B 加入、C 是外人
select pg_temp.login(:A);
set role authenticated;
insert into pg_temp.ctx values ('proom', public.create_room(jsonb_build_object('name', '推播房', 'mission', 'm', 'motivation', 'x',
  'startDate', current_date::text, 'endDate', (current_date + 10)::text, 'goalType', 'time', 'goalUnit', '分鐘', 'goalTarget', 100,
  'tasks', jsonb_build_array(jsonb_build_object('title', '拍照任務', 'trackingType', 'quantity', 'targetValue', 1, 'unit', '次')))
)::text);
insert into pg_temp.ctx select 'pcode', invite_code from public.rooms where name = '推播房';
reset role;
select pg_temp.login(:B);
set role authenticated;
select public.join_room((select v from pg_temp.ctx where k = 'pcode'));
-- token：只能透過 RPC 註冊；只看得到自己的
select public.register_push_token('fcm-token-b-1234567890', 'android', '1.0.0');
select public.register_push_token('fcm-token-b-1234567890', 'android', '1.0.1');
select pg_temp.expect_error($$select public.register_push_token('x', 'android')$$, 'token 太短');
select pg_temp.expect_error($$select public.register_push_token('fcm-token-b-1234567890', 'windows')$$, '不支援的平台');
do $$ begin
  assert (select count(*) from public.native_push_tokens) = 1, '同一個 token 不重複';
  assert (select app_version from public.native_push_tokens) = '1.0.1', '重新註冊更新版本';
end $$;
select pg_temp.expect_error($$update public.native_push_tokens set user_id = 'cccccccc-0000-0000-0000-000000000003'$$, '不能把 token 改給別人');
reset role;
select pg_temp.login(:C);
set role authenticated;
select public.register_push_token('apns-token-c-abcdef123456', 'ios', '1.0.0');
do $$ begin
  assert (select count(*) from public.native_push_tokens) = 1, 'C 只看得到自己的 token';
end $$;
delete from public.native_push_tokens where token = 'fcm-token-b-1234567890';
reset role;
do $$ begin
  assert (select count(*) from public.native_push_tokens where token = 'fcm-token-b-1234567890') = 1, 'C 刪不掉 B 的 token';
end $$;
-- 同一支手機換帳號：token 轉給新登入的人
select pg_temp.login(:C);
set role authenticated;
select public.register_push_token('fcm-token-b-1234567890', 'android', '1.0.2');
reset role;
do $$ begin
  assert (select user_id from public.native_push_tokens where token = 'fcm-token-b-1234567890') = 'cccccccc-0000-0000-0000-000000000003', 'token 轉給 C';
end $$;
select pg_temp.login(:B);
set role authenticated;
select public.register_push_token('fcm-token-b-1234567890', 'android', '1.0.3');
reset role;
-- A 發有照片的紀錄 → B 收到 friend_posted（B 有 token）；C 不是成員不會收到
select pg_temp.login(:A);
set role authenticated;
do $$
declare r uuid := (select v::uuid from pg_temp.ctx where k = 'proom');
  t uuid := (select id from public.tasks where room_id = (select v::uuid from pg_temp.ctx where k = 'proom') and title = '拍照任務');
begin
  insert into public.task_records (room_id, task_id, user_id, value, record_date, record_source)
    values (r, t, auth.uid(), 1, current_date, 'input');
  insert into public.task_records (room_id, task_id, user_id, value, record_date, record_source, photo)
    values (r, t, auth.uid(), 1, current_date, 'input', 'sb:x/a/1.jpg');
  insert into public.task_records (room_id, task_id, user_id, value, record_date, record_source, photo)
    values (r, t, auth.uid(), 1, current_date, 'input', 'sb:x/a/2.jpg');
  assert (select count(*) from public.notifications where topic = 'friend_posted') = 0, '不寫進 notifications';
end $$;
reset role;
do $$
declare r uuid := (select v::uuid from pg_temp.ctx where k = 'proom');
begin
  assert (select count(*) from public.friend_post_pushes where room_id = r) = 1, '30 分鐘內同一個人只通知一次';
  assert (select target_user_id from public.friend_post_pushes where room_id = r) = 'bbbbbbbb-0000-0000-0000-000000000002', '通知 B';
end $$;
select pg_temp.login(:B);
set role authenticated;
do $$ begin
  assert (select count(*) from public.notifications where topic = 'friend_posted') = 0, 'friend_posted 不出現在 App 的通知列表';
end $$;
reset role;
-- 30 分鐘過了：B 關掉這個房間的「朋友剛拍了」→ 不送；B 打開但封鎖 A → 不送
update public.friend_post_pushes set created_at = now() - interval '31 minutes';
update public.room_members set notify_prefs = notify_prefs || '{"posted": false}'
  where user_id = 'bbbbbbbb-0000-0000-0000-000000000002' and room_id = (select v::uuid from pg_temp.ctx where k = 'proom');
select pg_temp.login(:A);
set role authenticated;
insert into public.journal_entries (room_id, user_id, entry_date, content, visibility, photo)
  values ((select v::uuid from pg_temp.ctx where k = 'proom'), auth.uid(), current_date, '心得', 'room', 'sb:x/a/3.jpg');
reset role;
do $$ begin
  assert (select count(*) from public.friend_post_pushes where created_at > now() - interval '1 minute') = 0, '關掉 posted 就不送';
end $$;
update public.room_members set notify_prefs = notify_prefs || '{"posted": true}'
  where user_id = 'bbbbbbbb-0000-0000-0000-000000000002' and room_id = (select v::uuid from pg_temp.ctx where k = 'proom');
insert into public.blocks (blocker_id, blocked_id) values ('bbbbbbbb-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.login(:A);
set role authenticated;
insert into public.journal_entries (room_id, user_id, entry_date, content, visibility, photo)
  values ((select v::uuid from pg_temp.ctx where k = 'proom'), auth.uid(), current_date, '心得 2', 'room', 'sb:x/a/4.jpg');
reset role;
do $$ begin
  assert (select count(*) from public.friend_post_pushes where created_at > now() - interval '1 minute') = 0, '封鎖就不送';
end $$;
delete from public.blocks where blocker_id = 'bbbbbbbb-0000-0000-0000-000000000002' and blocked_id = 'aaaaaaaa-0000-0000-0000-000000000001';
-- 私人心得不送；分享到房間的心得有照片才送
select pg_temp.login(:A);
set role authenticated;
insert into public.journal_entries (room_id, user_id, entry_date, content, visibility, photo)
  values ((select v::uuid from pg_temp.ctx where k = 'proom'), auth.uid(), current_date, '私人', 'private', 'sb:x/a/5.jpg');
insert into public.journal_entries (room_id, user_id, entry_date, content, visibility)
  values ((select v::uuid from pg_temp.ctx where k = 'proom'), auth.uid(), current_date, '沒照片', 'room');
reset role;
do $$ begin
  assert (select count(*) from public.friend_post_pushes where created_at > now() - interval '1 minute') = 0, '私人心得／沒照片不送';
end $$;
select pg_temp.login(:A);
set role authenticated;
insert into public.journal_entries (room_id, user_id, entry_date, content, visibility, photo)
  values ((select v::uuid from pg_temp.ctx where k = 'proom'), auth.uid(), current_date, '分享', 'room', 'sb:x/a/6.jpg');
reset role;
do $$ begin
  assert (select count(*) from public.friend_post_pushes where created_at > now() - interval '1 minute') = 1, '分享到房間的照片心得會送';
end $$;
-- B 沒有推播裝置 → 不建通知
delete from public.native_push_tokens where user_id = 'bbbbbbbb-0000-0000-0000-000000000002';
update public.friend_post_pushes set created_at = now() - interval '31 minutes';
select pg_temp.login(:A);
set role authenticated;
insert into public.journal_entries (room_id, user_id, entry_date, content, visibility, photo)
  values ((select v::uuid from pg_temp.ctx where k = 'proom'), auth.uid(), current_date, '再分享', 'room', 'sb:x/a/7.jpg');
reset role;
do $$ begin
  assert (select count(*) from public.friend_post_pushes where created_at > now() - interval '1 minute') = 0, '沒有推播裝置就不建';
  assert (select count(*) from public.notifications where kind = 'chat') >= 1, '舊通知照常看得到（policy 沒壞）';
end $$;
select 'm3 push ok';

-- ── 25. v18：preview_room_by_code
select pg_temp.login(:A);
set role authenticated;
do $$
declare j jsonb; c text := (select invite_code from public.rooms where name = '快門房');
begin
  j := public.preview_room_by_code(lower(c));
  assert j ->> 'name' = '快門房', '用邀請碼看得到房名（大小寫不拘）';
  assert (j ->> 'members')::int >= 1, '有人數';
  assert j ? 'joined', '有沒有加入過';
  assert public.preview_room_by_code('ZZZZZZ') is null, '錯的碼回傳 null';
end $$;
reset role;
select 'v18 ok';

-- ── 26. M4：推播分類、勿擾、上限、合併、互動／旅程／提醒推播、最後感想
\set M '''d4d4d4d4-0000-0000-0000-000000000014'''
\set N '''e5e5e5e5-0000-0000-0000-000000000015'''
\set O '''f6f6f6f6-0000-0000-0000-000000000016'''
insert into auth.users (id, email, raw_user_meta_data) values
  (:M, 'm4d@example.com', '{"display_name":"小丁"}'),
  (:N, 'm4e@example.com', '{"display_name":"小鄂"}'),
  (:O, 'm4f@example.com', '{"display_name":"小方"}');
-- 一般使用者叫不到內部函式（schema 沒有開放）
select pg_temp.login(:M);
set role authenticated;
select pg_temp.expect_error($$select paipai_private.enqueue_push('d4d4d4d4-0000-0000-0000-000000000014'::uuid, 'recap', 'weekly_recap')$$, '使用者不能自己排推播');
do $$ begin
  assert (select count(*) from public.push_queue) = 0, '推播佇列讀不到任何一列';
end $$;
-- 偏好：只能用 RPC、會檢查分類
select public.set_push_prefs('{"categories": {"friends": false}, "quiet_enabled": false, "daily_cap": 5, "locale": "en"}');
select pg_temp.expect_error($$select public.set_push_prefs('{"categories": {"spam": true}}')$$, '不認得的分類');
select pg_temp.expect_error($$select public.set_push_prefs('{"daily_cap": 99}')$$, '上限超過範圍');
select pg_temp.expect_error($$insert into public.push_prefs (user_id) values ('e5e5e5e5-0000-0000-0000-000000000015')$$, '不能直接寫別人的偏好');
select public.set_push_prefs('{"categories": {"friends": true}}');
do $$ begin
  assert (select count(*) from public.push_prefs) = 1, '只看得到自己的偏好';
  assert (select categories ->> 'friends' from public.push_prefs) = 'true', '分類開關合併';
  assert (select daily_cap from public.push_prefs) = 5 and (select locale from public.push_prefs) = 'en', '其他欄位保留';
end $$;
select public.register_push_token('fcm-token-m4d-1234567890', 'android', '1.0.0');
insert into pg_temp.ctx values ('mroom', public.create_room(jsonb_build_object('name', '同行房', 'mission', 'm', 'motivation', 'x',
  'startDate', (current_date - 5)::text, 'endDate', (current_date + 20)::text, 'goalType', 'time', 'goalUnit', '分鐘', 'goalTarget', 1000,
  'tasks', jsonb_build_array(jsonb_build_object('title', '專注', 'trackingType', 'time', 'targetValue', 30, 'countsTowardRoom', true)))
)::text);
insert into pg_temp.ctx select 'mcode', invite_code from public.rooms where name = '同行房';
insert into pg_temp.ctx select 'mtask', id::text from public.tasks where title = '專注';
reset role;
select pg_temp.login(:N);
set role authenticated;
select public.set_push_prefs('{"quiet_enabled": false}');
select public.register_push_token('fcm-token-m4e-1234567890', 'android', '1.0.0');
select public.join_room((select v from pg_temp.ctx where k = 'mcode'));
reset role;
do $$ begin
  assert (select count(*) from public.push_queue where user_id = 'd4d4d4d4-0000-0000-0000-000000000014' and topic = 'joined' and status = 'pending') = 1, '有人加入 → D 收到（先等 2 分鐘合併）';
  assert (select params -> 'actors' ->> 0 from public.push_queue where topic = 'joined') = '小鄂', '記下名字';
end $$;
select pg_temp.login(:O);
set role authenticated;
select public.set_push_prefs('{"quiet_enabled": false}');
select public.register_push_token('fcm-token-m4f-1234567890', 'android', '1.0.0');
select public.join_room((select v from pg_temp.ctx where k = 'mcode'));
reset role;
do $$ begin
  assert (select count(*) from public.push_queue where user_id = 'd4d4d4d4-0000-0000-0000-000000000014' and topic = 'joined') = 1, '兩個人加入併成一則';
  assert (select count from public.push_queue where user_id = 'd4d4d4d4-0000-0000-0000-000000000014' and topic = 'joined') = 2, '合併的數量';
  assert (select count(*) from public.push_queue where user_id = 'e5e5e5e5-0000-0000-0000-000000000015' and topic = 'joined') = 1, 'E 也知道 F 加入';
end $$;
-- 時間到了才送；送出後 status = sent
do $$ begin
  assert paipai_private.push_tick(now() + interval '3 minutes') >= 2, 'tick 送出到期的';
  assert (select status from public.push_queue where user_id = 'd4d4d4d4-0000-0000-0000-000000000014' and topic = 'joined') = 'sent', '送出了';
end $$;

-- D 發照片 → E、F 按表情（併成一則）、E 留言、F 回覆
select pg_temp.login(:M);
set role authenticated;
do $$ begin
  insert into public.task_records (room_id, task_id, user_id, value, record_date, record_source, photo)
    values ((select v::uuid from pg_temp.ctx where k = 'mroom'), (select v::uuid from pg_temp.ctx where k = 'mtask'), auth.uid(), 30, current_date, 'manual', 'sb:x/d/1.jpg');
end $$;
insert into pg_temp.ctx select 'mrec', id::text from public.task_records where user_id = 'd4d4d4d4-0000-0000-0000-000000000014';
reset role;
select pg_temp.login(:N);
set role authenticated;
insert into public.post_likes (room_id, user_id, target_kind, target_id, emoji)
  values ((select v::uuid from pg_temp.ctx where k = 'mroom'), auth.uid(), 'record', (select v::uuid from pg_temp.ctx where k = 'mrec'), '🔥');
insert into public.post_comments (room_id, user_id, target_kind, target_id, content)
  values ((select v::uuid from pg_temp.ctx where k = 'mroom'), auth.uid(), 'record', (select v::uuid from pg_temp.ctx where k = 'mrec'), '好棒！');
reset role;
select pg_temp.login(:O);
set role authenticated;
insert into public.post_likes (room_id, user_id, target_kind, target_id, emoji)
  values ((select v::uuid from pg_temp.ctx where k = 'mroom'), auth.uid(), 'record', (select v::uuid from pg_temp.ctx where k = 'mrec'), '❤️');
insert into public.post_comments (room_id, user_id, target_kind, target_id, content)
  values ((select v::uuid from pg_temp.ctx where k = 'mroom'), auth.uid(), 'record', (select v::uuid from pg_temp.ctx where k = 'mrec'), '我也覺得');
reset role;
do $$ begin
  assert (select count(*) from public.push_queue where user_id = 'd4d4d4d4-0000-0000-0000-000000000014' and topic = 'reaction') = 1, '兩個表情併成一則';
  assert (select count from public.push_queue where user_id = 'd4d4d4d4-0000-0000-0000-000000000014' and topic = 'reaction') = 2, '表情數量';
  assert (select scheduled_for > now() + interval '60 seconds' from public.push_queue where user_id = 'd4d4d4d4-0000-0000-0000-000000000014' and topic = 'reaction'), '互動先等一下';
  assert (select count(*) from public.push_queue where user_id = 'd4d4d4d4-0000-0000-0000-000000000014' and topic = 'comment') = 1, '留言給作者（併成一則）';
  assert (select count from public.push_queue where user_id = 'd4d4d4d4-0000-0000-0000-000000000014' and topic = 'comment') = 2, '兩則留言';
  assert (select count(*) from public.push_queue where user_id = 'e5e5e5e5-0000-0000-0000-000000000015' and topic = 'comment_reply') = 1, '留言過的人收到回覆';
  assert (select count(*) from public.push_queue where user_id = 'f6f6f6f6-0000-0000-0000-000000000016' and topic = 'comment_reply') = 0, '自己留言不會通知自己';
end $$;
-- 同一個人對同一則再按一次（取消再按）不再推
select pg_temp.login(:N);
set role authenticated;
delete from public.post_likes where user_id = auth.uid();
insert into public.post_likes (room_id, user_id, target_kind, target_id, emoji)
  values ((select v::uuid from pg_temp.ctx where k = 'mroom'), auth.uid(), 'record', (select v::uuid from pg_temp.ctx where k = 'mrec'), '👏');
reset role;
do $$ begin
  assert paipai_private.push_tick(now() + interval '3 minutes') >= 1, '送出互動';
  assert (select count(*) from public.push_queue where user_id = 'd4d4d4d4-0000-0000-0000-000000000014' and topic = 'reaction') = 1, '同一個人同一則不再推';
end $$;
-- 封鎖：D 封鎖 F → F 的表情不推給 D
insert into public.blocks (blocker_id, blocked_id) values (:M, :O);
select pg_temp.login(:O);
set role authenticated;
insert into public.post_comments (room_id, user_id, target_kind, target_id, content)
  values ((select v::uuid from pg_temp.ctx where k = 'mroom'), auth.uid(), 'record', (select v::uuid from pg_temp.ctx where k = 'mrec'), '再一則');
reset role;
do $$ begin
  assert (select count(*) from public.push_queue where user_id = 'd4d4d4d4-0000-0000-0000-000000000014' and topic = 'comment' and status = 'pending') = 0, '封鎖的人不推';
end $$;
delete from public.blocks where blocker_id = :M;
-- 分類關掉：D 關掉互動 → 留言不推；聊天通知只留在 App 裡
select pg_temp.login(:M);
set role authenticated;
select public.set_push_prefs('{"categories": {"interact": false}}');
reset role;
select pg_temp.login(:N);
set role authenticated;
insert into public.post_comments (room_id, user_id, target_kind, target_id, content)
  values ((select v::uuid from pg_temp.ctx where k = 'mroom'), auth.uid(), 'record', (select v::uuid from pg_temp.ctx where k = 'mrec'), '關掉了嗎');
insert into public.messages (room_id, user_id, content) values ((select v::uuid from pg_temp.ctx where k = 'mroom'), auth.uid(), '@小丁 早安');
reset role;
do $$ begin
  assert (select count(*) from public.push_queue where user_id = 'd4d4d4d4-0000-0000-0000-000000000014' and topic = 'comment' and status = 'pending') = 0, '互動關掉就不推';
  assert (select count(*) from public.notifications where target_user_id = 'd4d4d4d4-0000-0000-0000-000000000014' and kind = 'chat') = 1, '聊天通知照樣在 App 裡';
end $$;
select pg_temp.login(:M);
set role authenticated;
select public.set_push_prefs('{"categories": {"interact": true}, "quiet_enabled": true, "quiet_start": "22:00", "quiet_end": "08:00"}');
reset role;
-- 勿擾時段（台北時間；D 沒設時區）
do $$
declare
  night timestamptz := ((current_date + 1)::timestamp + time '23:30') at time zone 'Asia/Taipei';
  morning timestamptz := ((current_date + 2)::timestamp + time '08:00') at time zone 'Asia/Taipei';
  noon timestamptz := ((current_date + 1)::timestamp + time '12:00') at time zone 'Asia/Taipei';
  id1 uuid;
  id2 uuid;
begin
  assert paipai_private.in_quiet_hours('d4d4d4d4-0000-0000-0000-000000000014', night), '23:30 在勿擾時段';
  assert not paipai_private.in_quiet_hours('d4d4d4d4-0000-0000-0000-000000000014', noon), '中午不在勿擾時段';
  assert paipai_private.quiet_ends_at('d4d4d4d4-0000-0000-0000-000000000014', night) between morning and morning + interval '15 minutes', '勿擾 08:00 結束';
  id1 := paipai_private.enqueue_push('d4d4d4d4-0000-0000-0000-000000000014', 'journey', 'ending_soon', (select v::uuid from pg_temp.ctx where k = 'mroom'), null, '{}', 'test-night', null, interval '0', null, night);
  assert (select scheduled_for >= morning from public.push_queue where id = id1), '旅程類延到勿擾結束';
  id2 := paipai_private.enqueue_push('d4d4d4d4-0000-0000-0000-000000000014', 'friends', 'joined', null, null, '{}', 'test-night-2', null, interval '0', null, night);
  assert id2 is null, '朋友動態在勿擾時段直接略過';
  assert paipai_private.dispatch_push(id1, night) = 'deferred', '時間還沒到又在勿擾 → 再延';
  assert paipai_private.dispatch_push(id1, morning + interval '20 minutes') = 'sent', '早上送出';
  assert paipai_private.enqueue_push('d4d4d4d4-0000-0000-0000-000000000014', 'journey', 'ending_soon', null, null, '{}', 'test-night', null, interval '0', null, noon) is null, '同一個 dedupe_key 不送第二次';
end $$;
-- 每日上限（互動不算）
do $$
declare
  noon timestamptz := ((current_date + 3)::timestamp + time '12:00') at time zone 'Asia/Taipei';
  i int;
begin
  update public.push_prefs set daily_cap = 2 where user_id = 'e5e5e5e5-0000-0000-0000-000000000015';
  for i in 1..3 loop
    perform paipai_private.enqueue_push('e5e5e5e5-0000-0000-0000-000000000015', 'recap', 'weekly_recap', null, null, '{}', 'cap-' || i, null, interval '0', null, noon + make_interval(mins => i));
  end loop;
  perform paipai_private.enqueue_push('e5e5e5e5-0000-0000-0000-000000000015', 'interact', 'cheer', null, null, '{}', 'cap-int', null, interval '0', null, noon + interval '5 minutes');
  assert (select count(*) from public.push_queue where dedupe_key like 'cap-%' and status = 'sent') = 3, '上限 2 則＋互動 1 則';
  assert (select skip_reason from public.push_queue where dedupe_key = 'cap-3') = 'cap', '第 3 則因為上限略過';
  -- 過期
  assert paipai_private.dispatch_push(paipai_private.enqueue_push('e5e5e5e5-0000-0000-0000-000000000015', 'streak', 'streak_risk', null, null, '{}', 'exp-1', null, interval '1 hour', interval '30 minutes', noon + interval '1 day'), noon + interval '1 day 2 hours') = 'expired', '過期就不送';
  update public.push_prefs set daily_cap = 3 where user_id = 'e5e5e5e5-0000-0000-0000-000000000015';
end $$;
-- 既有通知：朋友動態在上限內才推、會記一筆
do $$ begin
  assert paipai_private.notification_category('chat', null, gen_random_uuid()) = 'interact', '聊天＝互動';
  assert paipai_private.notification_category('nudge', null, null) is null, '每日提醒不分類';
  assert paipai_private.notification_category('started', null, gen_random_uuid()) = 'friends', '夥伴開始＝朋友動態';
  assert paipai_private.notification_category('nudge', 'quiz', null) = 'journey', '小測驗＝旅程';
end $$;

-- 排程：用指定的「現在」跑
do $$
declare
  tz text := 'Asia/Taipei';
  today date := (now() at time zone 'Asia/Taipei')::date;
  eve timestamptz := ((today + 1)::timestamp + time '19:15') at time zone 'Asia/Taipei';
  night timestamptz := ((today + 1)::timestamp + time '20:45') at time zone 'Asia/Taipei';
  room uuid := (select v::uuid from pg_temp.ctx where k = 'mroom');
  task uuid := (select v::uuid from pg_temp.ctx where k = 'mtask');
begin
  -- E 昨天註冊、從來沒拍 → 第 1 天晚上提醒
  update public.profiles set created_at = eve - interval '1 day' where id = 'e5e5e5e5-0000-0000-0000-000000000015';
  -- F 三天前拍過、之後沒來；D 最近有拍 → 提到 D
  insert into public.task_records (room_id, task_id, user_id, value, record_date, record_source)
    values (room, task, 'f6f6f6f6-0000-0000-0000-000000000016', 20, today - 2, 'manual');
  update public.task_records set created_at = eve - interval '3 days' where user_id = 'f6f6f6f6-0000-0000-0000-000000000016';
  -- D：今天、昨天都有紀錄（明天晚上 8 點 45 → 連續 2 天快斷了）
  insert into public.task_records (room_id, task_id, user_id, value, record_date, record_source)
    values (room, task, 'd4d4d4d4-0000-0000-0000-000000000014', 25, today - 1, 'manual');
  perform paipai_private.run_lifecycle_pushes(eve);
  assert (select count(*) from public.push_queue where user_id = 'e5e5e5e5-0000-0000-0000-000000000015' and topic = 'never_posted') = 1, '還沒拍第一張的提醒';
  assert (select (params ->> 'has_room')::boolean from public.push_queue where topic = 'never_posted' and user_id = 'e5e5e5e5-0000-0000-0000-000000000015'), '知道有加入旅程';
  assert (select count(*) from public.push_queue where user_id = 'f6f6f6f6-0000-0000-0000-000000000016' and topic = 'inactive') = 1, '三天沒來的提醒';
  assert (select params ->> 'friend_name' from public.push_queue where user_id = 'f6f6f6f6-0000-0000-0000-000000000016' and topic = 'inactive') = '小丁', '提到最近有拍的朋友';
  perform paipai_private.run_lifecycle_pushes(eve + interval '5 minutes');
  assert (select count(*) from public.push_queue where topic in ('never_posted', 'inactive') and user_id in ('e5e5e5e5-0000-0000-0000-000000000015', 'f6f6f6f6-0000-0000-0000-000000000016')) = 2, '再跑一次不重複';
  perform paipai_private.run_lifecycle_pushes(night);
  assert (select count(*) from public.push_queue where user_id = 'd4d4d4d4-0000-0000-0000-000000000014' and topic = 'streak_risk') = 1, '連續快斷了';
  assert (select (params ->> 'days')::int from public.push_queue where user_id = 'd4d4d4d4-0000-0000-0000-000000000014' and topic = 'streak_risk') = 2, '連續 2 天';
  assert (select count(*) from public.push_queue where user_id = 'e5e5e5e5-0000-0000-0000-000000000015' and topic = 'streak_risk' and dedupe_key like 'streak:%') = 0, '沒有連續的人不提醒';
  -- 週日晚上：每週回顧（這週有紀錄的人）
  perform paipai_private.run_lifecycle_pushes(((today + ((7 - extract(dow from today)::int) % 7))::timestamp + time '19:30') at time zone tz);
  assert (select count(*) from public.push_queue where user_id = 'd4d4d4d4-0000-0000-0000-000000000014' and topic = 'weekly_recap') = 1, '每週回顧';
  assert (select count(*) from public.push_queue where user_id = 'e5e5e5e5-0000-0000-0000-000000000015' and topic = 'weekly_recap' and dedupe_key like 'recap:%') = 0, '這週沒紀錄的人不送';
  -- 剩 2 天：早上 10 點半
  update public.rooms set end_date = today + 3 where id = room;
  perform paipai_private.run_lifecycle_pushes(((today + 1)::timestamp + time '10:30') at time zone tz);
  assert (select count(*) from public.push_queue where topic = 'ending_soon' and room_id = room and dedupe_key like 'ending:%') = 3, '每個成員都知道剩 2 天';
end $$;

-- 結束旅程 → 其他人收到「寫最後感想」；最後感想的權限
select pg_temp.login(:M);
set role authenticated;
select public.end_journey((select v::uuid from pg_temp.ctx where k = 'mroom'));
reset role;
do $$ begin
  assert (select count(*) from public.push_queue where topic = 'journey_ended' and room_id = (select v::uuid from pg_temp.ctx where k = 'mroom')) = 2, '結束的人以外都收到';
end $$;
select pg_temp.login(:N);
set role authenticated;
select pg_temp.expect_error($$select public.save_journey_reflection((select v::uuid from pg_temp.ctx where k = 'mroom'), '   ')$$, '空的感想');
select pg_temp.expect_error($$select public.save_journey_reflection((select v::uuid from pg_temp.ctx where k = 'mroom'), '好', 'sb:other/x.jpg')$$, '照片要是自己在這房間的');
select pg_temp.expect_error($$insert into public.journey_reflections (room_id, user_id, content) values ((select v::uuid from pg_temp.ctx where k = 'mroom'), auth.uid(), 'x')$$, '不能直接寫');
select public.save_journey_reflection((select v::uuid from pg_temp.ctx where k = 'mroom'), '三週下來最大的改變是每天都想動一動。', null, '💪');
select public.save_journey_reflection((select v::uuid from pg_temp.ctx where k = 'mroom'), '改一下：謝謝大家！',
  'sb:' || (select v from pg_temp.ctx where k = 'mroom') || '/e5e5e5e5-0000-0000-0000-000000000015/r.jpg', '🙏');
do $$ begin
  assert (select count(*) from public.journey_reflections) = 1, '每人一則（再存是更新）';
  assert (select content from public.journey_reflections) = '改一下：謝謝大家！', '更新了';
end $$;
reset role;
select pg_temp.login(:M);
set role authenticated;
do $$ begin
  assert (select count(*) from public.journey_reflections) = 1, '同房間的人看得到';
end $$;
update public.journey_reflections set content = '亂改';
do $$ begin
  assert (select content from public.journey_reflections) = '改一下：謝謝大家！', '改不到別人的（沒有 update policy）';
end $$;
reset role;
select pg_temp.login(:C);
set role authenticated;
do $$ begin
  assert (select count(*) from public.journey_reflections) = 0, '外人看不到';
end $$;
select pg_temp.expect_error($$select public.save_journey_reflection((select v::uuid from pg_temp.ctx where k = 'mroom'), '我不是成員')$$, '外人不能寫');
reset role;
do $$ begin
  assert (select count(*) from public.push_queue where topic = 'reflection_shared' and status = 'pending') = 2, '寫了感想 → 其他成員（等 10 分鐘合併）';
end $$;
-- E 退出房間 → 感想別人就看不到了
delete from public.room_members where user_id = :N and room_id = (select v::uuid from pg_temp.ctx where k = 'mroom');
select pg_temp.login(:M);
set role authenticated;
do $$ begin
  assert (select count(*) from public.journey_reflections) = 0, '作者不在房間裡就看不到';
end $$;
reset role;
select 'm4 push ok';
