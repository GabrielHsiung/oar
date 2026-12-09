-- 拍拍 — v11（2026-12-09）：私人小任務（只有自己看得到：任務、紀錄、清單都不給別人看）
-- 只新增欄位、函式與 alter policy。

alter table public.tasks add column is_private boolean not null default false;
alter table public.tasks add constraint tasks_private_needs_owner check (not is_private or owner_id is not null);
grant update (is_private) on public.tasks to authenticated;

-- 不受 RLS 影響地判斷任務是否「別人也看得到」
create or replace function public.task_visible(p_task uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select not t.is_private or t.owner_id = auth.uid() from tasks t where t.id = p_task), false);
$$;
grant execute on function public.task_visible(uuid) to authenticated;

alter policy tasks_select on public.tasks
  using (public.is_room_member(room_id) and (not is_private or owner_id = auth.uid()));
alter policy records_select on public.task_records
  using (public.is_room_member(room_id) and (user_id = auth.uid() or public.task_visible(task_id)));
alter policy checklist_select on public.checklist_items
  using (public.is_room_member(room_id) and public.task_visible(task_id));
alter policy goals_select on public.personal_goals
  using (public.is_room_member(room_id) and (user_id = auth.uid() or public.task_visible(task_id)));

-- 私人任務開始計時不寫進大家看得到的動態
create or replace function public.start_timer_v2(p_task uuid, p_photo text default null, p_note text default '')
returns public.task_sessions language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  k tasks%rowtype;
  s task_sessions;
begin
  if me is null then raise exception '請先登入'; end if;
  select * into k from tasks where id = p_task;
  if not found or not is_room_member(k.room_id) or (k.is_private and k.owner_id <> me) then raise exception '找不到任務。'; end if;
  if k.tracking_type <> 'time' then raise exception '這個任務不是時間型。'; end if;
  if not is_room_active(k.room_id) then raise exception '這段旅程已經結束了。'; end if;
  if exists (select 1 from task_sessions where user_id = me) then raise exception '還有其他任務在計時中，請先結束它。'; end if;
  insert into task_sessions (room_id, task_id, user_id, start_time, resumed_at, status, start_photo, start_note)
    values (k.room_id, k.id, me, now(), now(), 'running', nullif(p_photo, ''), left(coalesce(p_note, ''), 80)) returning * into s;
  if not k.is_private then
    insert into activity_logs (room_id, user_id, activity_type, metadata)
      values (k.room_id, me, 'task_started', jsonb_build_object('taskTitle', k.title) || case when coalesce(p_note, '') <> '' then jsonb_build_object('note', left(p_note, 80)) else '{}'::jsonb end);
  end if;
  return s;
end;
$$;
