-- 拍拍 — v15：start_timer_v3（原生 App 離線先開始計時用）
-- 只新增函式；不改 v2（網頁版照用）。
--   p_id：前端產生的 session id → 重送安全（同一個 id 已存在就直接回傳，不會報「還有其他任務在計時中」）
--   p_started_at：離線時按下快門的時間（夾在「現在往前 12 小時」到「現在」之間，避免時鐘亂跳）
create or replace function public.start_timer_v3(
  p_id uuid, p_task uuid, p_photo text default null, p_note text default '', p_started_at timestamptz default null
)
returns public.task_sessions language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  k tasks%rowtype;
  s task_sessions;
  t timestamptz := least(now(), greatest(coalesce(p_started_at, now()), now() - interval '12 hours'));
begin
  if me is null then raise exception '請先登入'; end if;
  if p_id is null then raise exception '缺少計時 id。'; end if;
  select * into s from task_sessions where id = p_id;
  if found then
    if s.user_id <> me then raise exception '找不到計時。'; end if;
    return s;
  end if;
  select * into k from tasks where id = p_task;
  if not found or not is_room_member(k.room_id) or (k.is_private and k.owner_id <> me) then raise exception '找不到任務。'; end if;
  if k.tracking_type <> 'time' then raise exception '這個任務不是時間型。'; end if;
  if not is_room_active(k.room_id) then raise exception '這段旅程已經結束了。'; end if;
  if exists (select 1 from task_sessions where user_id = me) then raise exception '還有其他任務在計時中，請先結束它。'; end if;
  insert into task_sessions (id, room_id, task_id, user_id, start_time, resumed_at, status, start_photo, start_note)
    values (p_id, k.room_id, k.id, me, t, t, 'running', nullif(p_photo, ''), left(coalesce(p_note, ''), 80)) returning * into s;
  if not k.is_private then
    insert into activity_logs (room_id, user_id, activity_type, metadata)
      values (k.room_id, me, 'task_started', jsonb_build_object('taskTitle', k.title) || case when coalesce(p_note, '') <> '' then jsonb_build_object('note', left(p_note, 80)) else '{}'::jsonb end);
  end if;
  return s;
end;
$$;
grant execute on function public.start_timer_v3(uuid, uuid, text, text, timestamptz) to authenticated;
