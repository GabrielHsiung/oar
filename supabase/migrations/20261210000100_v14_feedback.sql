-- 拍拍 — v14：給拍拍評分、意見回饋／回報問題
-- 只新增表與政策；storage 政策用 alter policy 加一個資料夾（本機測試沒有 storage schema 就略過）。

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('rating', 'feedback', 'bug')),
  stars int check (stars between 1 and 5),
  message text not null default '' check (char_length(message) <= 2000),
  -- 截圖（照片參照 sb:feedback/{user_id}/…）
  photo text check (photo is null or char_length(photo) <= 300),
  app_version text not null default '' check (char_length(app_version) <= 40),
  platform text not null default '' check (char_length(platform) <= 40),
  created_at timestamptz not null default now(),
  check (kind <> 'rating' or stars is not null),
  check (kind = 'rating' or char_length(btrim(message)) > 0)
);
create index on public.feedback (created_at);
alter table public.feedback enable row level security;
-- 只能送自己的；讀取由後台 service role 做
create policy feedback_insert on public.feedback for insert to authenticated with check (user_id = (select auth.uid()));
create trigger feedback_created_at before insert on public.feedback for each row execute function public.force_created_at();

-- 截圖放在 photos bucket 的 feedback/{user_id}/：自己可以上傳、只有自己看得到（後台用 service role）
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    execute $p$alter policy photos_select on storage.objects
      using (bucket_id = 'photos' and case
        when (storage.foldername(name))[1] = 'avatars' then true
        when (storage.foldername(name))[1] = 'feedback' then (storage.foldername(name))[2] = auth.uid()::text
        else public.is_room_member(((storage.foldername(name))[1])::uuid) end)$p$;
    execute $p$alter policy photos_insert on storage.objects
      with check (bucket_id = 'photos' and (storage.foldername(name))[2] = auth.uid()::text
        and case when (storage.foldername(name))[1] in ('avatars', 'feedback') then true
          else public.is_room_member(((storage.foldername(name))[1])::uuid) end)$p$;
  end if;
end $$;
