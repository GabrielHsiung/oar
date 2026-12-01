-- 同航 OAR — Supabase 安全建議（database linter）修正
alter function public.force_created_at() set search_path = public;
alter function public.create_room_goal_guard() set search_path = public;
alter function public.guard_room_status() set search_path = public;
alter function public.touch_updated_at() set search_path = public;

-- trigger 函式不需要被直接呼叫
revoke execute on function public.handle_new_user(), public.log_mission_revision() from public, anon, authenticated;
-- 權限輔助函式只給登入者（RLS 會用到）
revoke execute on function public.is_room_member(uuid), public.is_room_admin(uuid), public.is_room_active(uuid), public.shares_room_with(uuid) from public, anon;
grant execute on function public.is_room_member(uuid), public.is_room_admin(uuid), public.is_room_active(uuid), public.shares_room_with(uuid) to authenticated;
