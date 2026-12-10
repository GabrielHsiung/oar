-- 拍拍 — M3：通知 → 推播同時送 Web Push 與原生（FCM／APNs）
-- 只有 create or replace、放寬 check、alter policy；不刪資料。
--
-- 流程不變：notifications insert → trigger push_notification() → pg_net 呼叫 Edge Function send-push
-- （body = { notification_id }，header x-push-secret）。send-push 自己查 push_subscriptions（網頁）
-- 與 native_push_tokens（App），沒有設定 FCM／APNs secrets 的平台安靜略過。

-- 新的通知種類「朋友剛拍了」：kind = 'posted'、topic = 'friend_posted'（只用來推播，見下面的 select policy）
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('nudge', 'started', 'done', 'chat', 'posted'));
alter table public.notifications drop constraint if exists notifications_topic_check;
alter table public.notifications add constraint notifications_topic_check
  check (topic is null or topic in ('join_request', 'join_approved', 'join_rejected', 'quiz', 'friend_posted'));

-- 「朋友剛拍了」只推播、不進 App 內的通知列表（照片本身已經在動態裡；舊版網頁／App 也不認得這個主題）
alter policy notifications_select on public.notifications
  using ((target_user_id = (select auth.uid()) or sender_id = (select auth.uid())) and topic is distinct from 'friend_posted');

-- 這個人有沒有任何可以推播的裝置（網頁訂閱或原生 token）
create or replace function public.has_push_target(p_user uuid)
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  -- 只給資料庫內部（trigger）用：一般使用者直接呼叫就擋掉
  if current_user in ('authenticated', 'anon') then raise exception '不能直接呼叫'; end if;
  return exists (select 1 from push_subscriptions where user_id = p_user)
      or exists (select 1 from native_push_tokens where user_id = p_user);
end;
$$;

create or replace function public.push_notification()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  fn_url text;
  secret text;
begin
  if not exists (select 1 from pg_extension where extname = 'pg_net') then return new; end if;
  -- 關掉「敲一下推播」的人：通知照樣留在 App 裡，只是不推播
  if new.kind = 'nudge' and new.sender_id is not null
     and exists (select 1 from profiles where id = new.target_user_id and not nudge_push) then
    return new;
  end if;
  select value into fn_url from app_config where key = 'push_function_url';
  select value into secret from app_config where key = 'push_secret';
  if fn_url is null or secret is null then return new; end if;
  if not public.has_push_target(new.target_user_id) then return new; end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3)'
    using fn_url,
      jsonb_build_object('notification_id', new.id),
      jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', secret);
  return new;
end;
$$;
