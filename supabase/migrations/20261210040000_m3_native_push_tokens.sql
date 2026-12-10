-- 拍拍 — M3（2026-12-10）：原生推播的裝置 token（Android＝FCM registration token、iOS＝APNs device token）
-- 只新增表、函式；不刪任何東西。
--
-- App 用 expo-notifications 的 getDevicePushTokenAsync() 拿到「原生」token（不經過 Expo 推播服務），
-- 呼叫 register_push_token() 存進來；登出時 unregister_push_token()。
-- Edge Function send-push 用 service role 讀這張表，送 FCM HTTP v1／APNs；token 失效（404／410／UNREGISTERED）就刪掉。

create table public.native_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform text not null check (platform in ('android', 'ios')),
  token text not null unique check (char_length(token) between 8 and 4096),
  app_version text check (app_version is null or char_length(app_version) <= 40),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index on public.native_push_tokens (user_id);
alter table public.native_push_tokens enable row level security;

-- 只看得到／刪得掉／改得到自己的（新增一律走 register_push_token：同一支手機換帳號時 token 要轉給新的人）
create policy native_push_select on public.native_push_tokens for select to authenticated using (user_id = (select auth.uid()));
create policy native_push_insert on public.native_push_tokens for insert to authenticated with check (user_id = (select auth.uid()));
create policy native_push_update on public.native_push_tokens for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy native_push_delete on public.native_push_tokens for delete to authenticated using (user_id = (select auth.uid()));

-- 註冊（或更新）這台裝置的 token。token 已經屬於別人（同一支手機換了帳號）→ 轉給我。
-- 每個人最多留 10 支裝置（最舊的先刪），避免一直重灌留下一堆失效 token。
create or replace function public.register_push_token(p_token text, p_platform text, p_app_version text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception '請先登入'; end if;
  if p_platform not in ('android', 'ios') then raise exception '不支援的平台：%', p_platform; end if;
  if p_token is null or char_length(p_token) not between 8 and 4096 then raise exception 'token 格式不對'; end if;
  insert into native_push_tokens (user_id, platform, token, app_version)
    values (me, p_platform, p_token, left(p_app_version, 40))
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform, app_version = excluded.app_version, last_seen_at = now();
  delete from native_push_tokens
  where user_id = me and id in (
    select id from native_push_tokens where user_id = me order by last_seen_at desc offset 10
  );
end;
$$;
grant execute on function public.register_push_token(text, text, text) to authenticated;

-- 取消這台裝置（登出、在設定裡關掉推播）。只刪得到自己的。
create or replace function public.unregister_push_token(p_token text)
returns void language sql security definer set search_path = public as $$
  delete from native_push_tokens where token = p_token and user_id = auth.uid();
$$;
grant execute on function public.unregister_push_token(text) to authenticated;
