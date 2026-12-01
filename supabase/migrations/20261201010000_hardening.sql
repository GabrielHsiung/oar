-- 同航 OAR — 權限補強（整合檢查後的調整）

-- 1. 個人目標、顯示名稱的變更也即時同步
alter publication supabase_realtime add table public.personal_goals, public.profiles;

-- 2. 結束旅程只能走 end_journey（才會清掉計時、留下動態）
revoke update (status) on public.rooms from authenticated;

-- 3. 前端只能寫這些類型的動態；joined／task_started／journey_ended 只由伺服器函式產生
drop policy activity_insert on public.activity_logs;
create policy activity_insert on public.activity_logs for insert to authenticated
  with check (
    user_id = auth.uid() and public.is_room_member(room_id)
    and activity_type in ('record_added', 'task_completed', 'journal_shared', 'milestone', 'mission_updated', 'rest_day')
  );

-- 4. 建立時間一律用伺服器時間，避免偽造順序
create or replace function public.force_created_at()
returns trigger language plpgsql as $$
begin
  new.created_at := now();
  return new;
end;
$$;
create trigger activity_created_at before insert on public.activity_logs for each row execute function public.force_created_at();
create trigger records_created_at before insert on public.task_records for each row execute function public.force_created_at();
create trigger reactions_created_at before insert on public.reactions for each row execute function public.force_created_at();
create trigger journal_created_at before insert on public.journal_entries for each row execute function public.force_created_at();

-- 5. Checklist 型房間建立時，目標量由里程碑數決定，前端傳 0 也不會失敗
create or replace function public.create_room_goal_guard()
returns trigger language plpgsql as $$
begin
  if new.goal_type = 'checklist' and (new.goal_target is null or new.goal_target <= 0) then
    new.goal_target := 1;
  end if;
  return new;
end;
$$;
create trigger rooms_goal_guard before insert on public.rooms for each row execute function public.create_room_goal_guard();
