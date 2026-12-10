-- 拍拍 — v18：用邀請碼先看房間長怎樣（加入前預覽）
-- 只讀、只回傳加入前該看到的東西（名字、封面、主題、人數、狀態），不回傳成員名單或內容。
create or replace function public.preview_room_by_code(p_code text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  r rooms%rowtype;
  n int;
begin
  if auth.uid() is null then raise exception '請先登入'; end if;
  select * into r from rooms where invite_code = upper(trim(p_code));
  if not found then return null; end if;
  select count(*) into n from room_members where room_id = r.id;
  return jsonb_build_object(
    'id', r.id, 'name', r.name, 'cover', r.cover, 'theme', r.theme,
    'members', n, 'memberLimit', r.member_limit, 'status', r.status,
    'joined', exists (select 1 from room_members where room_id = r.id and user_id = auth.uid())
  );
end;
$$;
grant execute on function public.preview_room_by_code(text) to authenticated;
