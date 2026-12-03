-- 同航 OAR — v7（2026-12-04）：每日計畫（清單項目綁日期）、封存／刪除房間
-- 只新增欄位與 policy，不刪任何東西。

-- 清單項目綁某一天（像讀經計畫：每天要讀的不一樣）；null＝每天都有
alter table public.checklist_items add column plan_date date;
create index on public.checklist_items (task_id, plan_date);

-- 封存是每個人自己的（從「我的旅程」收起來，不影響別人）
alter table public.room_members add column archived_at timestamptz;
grant update (archived_at) on public.room_members to authenticated;

-- 房主可以刪除整個房間（相關資料跟著刪除）
create policy rooms_delete on public.rooms for delete to authenticated using (public.is_room_admin(id));

-- 修正：提醒時間在 23:30 以後時，「時間 + 30 分鐘」會繞回 00:xx 導致永遠不寄；改用時間戳相減
create or replace function public.send_daily_reminders()
returns int language plpgsql security definer set search_path = public as $$
declare
  m record;
  n int := 0;
  local_now timestamp;
  local_day date;
  diff interval;
begin
  for m in
    select rm.*, r.name as room_name
    from room_members rm join rooms r on r.id = rm.room_id
    where rm.reminder_time is not null and r.status = 'active' and rm.archived_at is null
  loop
    local_now := now() at time zone m.reminder_tz;
    local_day := local_now::date;
    continue when m.reminded_on = local_day;
    diff := local_now - (local_day + m.reminder_time);
    continue when diff < interval '0' or diff > interval '30 minutes';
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
