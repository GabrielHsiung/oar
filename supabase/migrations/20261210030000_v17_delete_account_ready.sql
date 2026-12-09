-- 拍拍 — v17：刪除帳號前的檢查（只讀）
-- 前端會先刪自己的照片檔再呼叫 delete_my_account；如果伺服器還沒有那個函式，照片會先被刪掉、帳號卻還在。
-- 所以先問這個：delete_my_account 存在才往下做。
create or replace function public.delete_account_ready()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'delete_my_account'
  );
$$;
grant execute on function public.delete_account_ready() to authenticated;
