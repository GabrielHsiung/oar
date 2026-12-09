-- 拍拍 — v14：刪除帳號（App Store 5.1.1(v)／Google Play 都要求 App 內可以刪除帳號）
-- 只新增函式；刪除只發生在函式本體裡、而且只刪呼叫者自己的資料。
--
-- 做法：
--   1. 我開的／我是唯一管理員的房間：還有別人 → 交給最早加入的人（優先其他管理員）並升為管理員；只剩我 → 整間刪掉
--   2. 沒有 on delete cascade 的外鍵先處理：
--      tasks.created_by → 房主；我自己的個人任務（owner_id）→ 刪掉；
--      checklist_items.completed_by → null；quizzes.created_by → 房主；mission_revisions.edited_by → 我改的紀錄刪掉
--   3. 刪 auth.users → profiles 與其餘所有資料 on delete cascade
--   照片檔（storage）不能用 SQL 刪（Supabase 擋直接刪 storage.objects），由前端在呼叫前刪自己的檔案。

create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  rid uuid;
  heir uuid;
begin
  if me is null then raise exception '請先登入'; end if;

  for rid in
    select r.id from rooms r
    where r.created_by = me
       or (exists (select 1 from room_members m where m.room_id = r.id and m.user_id = me and m.role = 'admin')
           and not exists (select 1 from room_members m where m.room_id = r.id and m.user_id <> me and m.role = 'admin'))
  loop
    select m.user_id into heir from room_members m
      where m.room_id = rid and m.user_id <> me
      order by (m.role = 'admin') desc, m.joined_at asc, m.user_id
      limit 1;
    if heir is null then
      delete from rooms where id = rid;
    else
      update room_members set role = 'admin' where room_id = rid and user_id = heir;
      update rooms set created_by = heir where id = rid and created_by = me;
    end if;
  end loop;

  delete from tasks where owner_id = me;
  update tasks t set created_by = r.created_by from rooms r where r.id = t.room_id and t.created_by = me;
  update quizzes q set created_by = r.created_by from rooms r where r.id = q.room_id and q.created_by = me;
  update checklist_items set completed_by = null where completed_by = me;
  delete from mission_revisions where edited_by = me;

  delete from auth.users where id = me;
end;
$$;
grant execute on function public.delete_my_account() to authenticated;
