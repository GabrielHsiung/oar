-- 拍拍 — v16：pause_timer_v2／resume_timer_v2（原生 App 離線暫停／繼續用；帶按下的時間）
-- 只新增函式。時間夾在 [上一次開始／繼續的時間, now()]，不會讓累積時間變負或超過現在。
create or replace function public.pause_timer_v2(p_at timestamptz default null)
returns public.task_sessions language plpgsql security definer set search_path = public as $$
declare s task_sessions;
begin
  select * into s from task_sessions where user_id = auth.uid() and status = 'running';
  if not found then raise exception '沒有進行中的計時。'; end if;
  update task_sessions
    set accumulated_seconds = accumulated_seconds
          + extract(epoch from least(now(), greatest(coalesce(p_at, now()), s.resumed_at)) - s.resumed_at),
        resumed_at = null, status = 'paused'
    where id = s.id returning * into s;
  return s;
end;
$$;
grant execute on function public.pause_timer_v2(timestamptz) to authenticated;

create or replace function public.resume_timer_v2(p_at timestamptz default null)
returns public.task_sessions language plpgsql security definer set search_path = public as $$
declare s task_sessions;
begin
  update task_sessions
    set resumed_at = least(now(), greatest(coalesce(p_at, now()), now() - interval '12 hours')), status = 'running'
    where user_id = auth.uid() and status = 'paused' returning * into s;
  if not found then raise exception '沒有暫停中的計時。'; end if;
  return s;
end;
$$;
grant execute on function public.resume_timer_v2(timestamptz) to authenticated;
