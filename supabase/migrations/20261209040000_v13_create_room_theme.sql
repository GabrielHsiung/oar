-- 拍拍 — v13：create_room 帶入特別房間主題（Plus 檢查在 rooms_limit_plan trigger）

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
    start_date, end_date, goal_mode, goal_type, goal_unit, goal_target, ends_on_goal, invite_code, member_limit, created_by, theme)
  values (
    new_room, p ->> 'name', coalesce(p ->> 'description', ''), coalesce(p ->> 'cover', 'boat'), nullif(p ->> 'coverPhoto', ''),
    p ->> 'mission', p ->> 'motivation', coalesce(p ->> 'hopedChange', ''), coalesce(p ->> 'expectedOutcome', ''),
    (p ->> 'startDate')::date, nullif(p ->> 'endDate', '')::date, coalesce(p ->> 'goalMode', 'total'), p ->> 'goalType', p ->> 'goalUnit',
    greatest(coalesce((p ->> 'goalTarget')::numeric, 1), 0.0001), coalesce((p ->> 'endsOnGoal')::boolean, false),
    generate_invite_code(), coalesce((p ->> 'memberLimit')::int, 8), me, nullif(p ->> 'theme', '')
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
