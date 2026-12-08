-- 拍拍 — v10（2026-12-09）：敲一下改成「收的人自己決定多久能被敲一次、要不要推播」；只在某一天的任務（像課表）
-- 只新增欄位與 create or replace。

-- 收到敲一下的設定：0＝隨時都能敲；>0＝同一個人每 N 秒只能敲我一次；-1＝不接受敲
alter table public.profiles
  add column nudge_gap_seconds int not null default 0 check (nudge_gap_seconds = -1 or nudge_gap_seconds between 0 and 86400),
  add column nudge_push boolean not null default true;

create or replace function public.limit_nudges()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  gap int;
begin
  -- 系統通知（sender 為 null）不受限制
  if new.kind <> 'nudge' or new.sender_id is null then return new; end if;
  select nudge_gap_seconds into gap from profiles where id = new.target_user_id;
  if coalesce(gap, 0) = -1 then
    raise exception '對方目前不接受敲一下。';
  end if;
  if coalesce(gap, 0) > 0 and exists (
    select 1 from notifications
    where kind = 'nudge' and sender_id = new.sender_id and target_user_id = new.target_user_id
      and created_at > now() - make_interval(secs => gap)
  ) then
    raise exception '對方設定每 % 只能被同一個人敲一次，等一下再敲吧。',
      case when gap >= 3600 then (gap / 3600) || ' 小時' when gap >= 60 then (gap / 60) || ' 分鐘' else gap || ' 秒' end;
  end if;
  return new;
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
  if not exists (select 1 from push_subscriptions where user_id = new.target_user_id) then return new; end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3)'
    using fn_url,
      jsonb_build_object('notification_id', new.id),
      jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', secret);
  return new;
end;
$$;

-- 只在某一天出現的任務（像課表：12/10 背單字、12/11 寫報告）；null＝照排程
alter table public.tasks add column only_date date;
grant update (only_date) on public.tasks to authenticated;
