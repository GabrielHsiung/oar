-- 同航 OAR — v5 RPC：結束計時時一起存備註／照片（紀錄 id 由前端給，樂觀更新的 id 才會一致）；
-- create_room 支援輸入方式、排程、打勾型、每日清單。只有 create or replace，不刪任何東西。

create or replace function public.finish_timer_v2(p_id uuid, p_tz text default 'Asia/Taipei', p_note text default '', p_photo text default null)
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
  -- 動態（record_added／里程碑／今日達標）由前端照本地計算的結果寫入
  insert into task_records (id, room_id, task_id, user_id, value, record_date, note, photo, record_source)
    values (coalesce(p_id, gen_random_uuid()), s.room_id, s.task_id, me, mins, (s.start_time at time zone p_tz)::date,
      left(coalesce(p_note, ''), 1000), nullif(p_photo, ''), 'timer');
  return mins;
end;
$$;
grant execute on function public.finish_timer_v2(uuid, text, text, text) to authenticated;

create or replace function public.create_room(p jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  new_room uuid := coalesce((p ->> 'id')::uuid, gen_random_uuid());
  t jsonb;
  task_id uuid;
  item text;
  idx int;
  v_goal numeric;
begin
  if me is null then raise exception '請先登入'; end if;

  insert into rooms (id, name, description, cover, cover_photo, mission, motivation, hoped_change, expected_outcome,
    start_date, end_date, goal_mode, goal_type, goal_unit, goal_target, ends_on_goal, invite_code, member_limit, created_by)
  values (
    new_room, p ->> 'name', coalesce(p ->> 'description', ''), coalesce(p ->> 'cover', 'boat'), nullif(p ->> 'coverPhoto', ''),
    p ->> 'mission', p ->> 'motivation', coalesce(p ->> 'hopedChange', ''), coalesce(p ->> 'expectedOutcome', ''),
    (p ->> 'startDate')::date, nullif(p ->> 'endDate', '')::date, coalesce(p ->> 'goalMode', 'total'), p ->> 'goalType', p ->> 'goalUnit',
    greatest(coalesce((p ->> 'goalTarget')::numeric, 1), 0.0001), coalesce((p ->> 'endsOnGoal')::boolean, false),
    generate_invite_code(), coalesce((p ->> 'memberLimit')::int, 8), me
  );
  insert into room_members (room_id, user_id, role) values (new_room, me, 'admin');

  for t in select * from jsonb_array_elements(coalesce(p -> 'tasks', '[]'::jsonb)) loop
    insert into tasks (id, room_id, title, description, tracking_type, target_value, target_period, unit, counts_toward_room,
      input_mode, schedule_days, times_per_week, simple_check, created_by)
    values (
      coalesce((t ->> 'id')::uuid, gen_random_uuid()), new_room, t ->> 'title', coalesce(t ->> 'description', ''),
      t ->> 'trackingType', coalesce((t ->> 'targetValue')::numeric, 0), coalesce(t ->> 'targetPeriod', 'daily'),
      case when t ->> 'trackingType' = 'time' then '分鐘' else coalesce(t ->> 'unit', '') end,
      coalesce((t ->> 'countsTowardRoom')::boolean, false),
      coalesce(nullif(t ->> 'inputMode', ''), 'amount'),
      coalesce(array(select (jsonb_array_elements_text(coalesce(t -> 'scheduleDays', '[]'::jsonb)))::int), '{}'),
      nullif(t ->> 'timesPerWeek', '')::int,
      coalesce((t ->> 'simpleCheck')::boolean, false),
      me
    ) returning id into task_id;
    idx := 0;
    for item in select jsonb_array_elements_text(coalesce(t -> 'checklist', '[]'::jsonb)) loop
      insert into checklist_items (room_id, task_id, user_id, title, sort_order, is_daily)
        values (new_room, task_id, null, item, idx, coalesce((t ->> 'checklistDaily')::boolean, false));
      idx := idx + 1;
    end loop;
  end loop;

  if p ->> 'goalType' = 'checklist' then
    select count(*) into v_goal from checklist_items c join tasks k on k.id = c.task_id
      where c.room_id = new_room and c.user_id is null and k.counts_toward_room and not c.is_daily;
    if v_goal > 0 then update rooms set goal_target = v_goal where id = new_room; end if;
  end if;

  insert into activity_logs (room_id, user_id, activity_type) values (new_room, me, 'joined');
  return new_room;
end;
$$;
