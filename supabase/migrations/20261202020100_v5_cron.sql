-- 每 5 分鐘檢查每日提醒（需要 pg_cron；本機測試沒有就略過）
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('oar-daily-reminders', '*/5 * * * *', 'select public.send_daily_reminders()');
  end if;
end;
$$;
