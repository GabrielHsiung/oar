-- 同航 OAR — v8（2026-12-06）：拍照打卡（出發拍一張開始計時、抵達拍一張結束），表情回應
-- 只新增欄位與 create or replace 函式。

alter table public.task_sessions
  add column start_photo text check (start_photo is null or char_length(start_photo) <= 300),
  add column start_note text not null default '' check (char_length(start_note) <= 80);

alter table public.task_records
  add column start_photo text check (start_photo is null or char_length(start_photo) <= 300),
  add column start_note text not null default '' check (char_length(start_note) <= 80);

-- 表情回應：沿用 post_likes，一人對一則貼文一個表情
alter table public.post_likes
  add column emoji text not null default '❤️' check (char_length(emoji) between 1 and 16);

create or replace function public.start_timer_v2(p_task uuid, p_photo text default null, p_note text default '')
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
  insert into task_sessions (room_id, task_id, user_id, start_time, resumed_at, status, start_photo, start_note)
    values (k.room_id, k.id, me, now(), now(), 'running', nullif(p_photo, ''), left(coalesce(p_note, ''), 80)) returning * into s;
  insert into activity_logs (room_id, user_id, activity_type, metadata)
    values (k.room_id, me, 'task_started', jsonb_build_object('taskTitle', k.title) || case when coalesce(p_note, '') <> '' then jsonb_build_object('note', left(p_note, 80)) else '{}'::jsonb end);
  return s;
end;
$$;
grant execute on function public.start_timer_v2(uuid, text, text) to authenticated;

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
    values (coalesce(p_id, gen_random_uuid()), s.room_id, s.task_id, me, mins, (s.start_time at time zone p_tz)::date,
      left(coalesce(p_note, ''), 1000), nullif(p_photo, ''), 'timer', s.start_photo, s.start_note);
  return mins;
end;
$$;
grant execute on function public.finish_timer_v3(uuid, text, text, text) to authenticated;
