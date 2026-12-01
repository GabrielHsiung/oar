# Phase 2–5 架構說明（資料庫版）

## 雙模式
- `src/lib/supabase/config.ts` 的 `isSupabaseConfigured`：有環境變數 → **正式模式**；沒有 → **示範模式**（Phase 1 的 localStorage）。
- 頁面完全不分模式，一律 `usePrototype()`（名稱保留以免大改）。差別只在 store 內部。

## 資料庫
- Migration：`supabase/migrations/*.sql`。欄位＝`src/lib/types.ts` 的 snake_case（`hopedChange` → `hoped_change`）。
- 例外：`checklist_items` 多一個 `room_id`（給 RLS 用）；`mission_revisions.field` 存 camelCase 值（`hopedChange`）。
- 本機測試：`bash supabase/tests/run-local.sh`（需要 PostgreSQL 15+），會跑 `rls.test.sql` 的權限與流程測試。
- 只能走 RPC 的寫入（表沒有開直接寫入權限）：
  | 動作 | RPC |
  |---|---|
  | 建立房間 | `create_room(p jsonb)`：p 為 camelCase 的 CreateRoomInput＋可選 `id`、tasks[].id；伺服器產生邀請碼 |
  | 加入房間 | `join_room(p_code)` → room id |
  | 開始／暫停／繼續／結束／取消計時 | `start_timer(p_task)`、`pause_timer()`、`resume_timer()`、`finish_timer(p_tz)` → 分鐘數（0＝不到一分鐘沒存）、`cancel_timer()` |
  | 結束旅程 | `end_journey(p_room)` |
  | 共同使命修改紀錄 | trigger 自動寫入 `mission_revisions`，前端不寫 |
- 伺服器端共同進度：view `room_progress`（成果頁與驗證用；selectors 規則一致）。

## 正式模式的 store 同步策略
1. 登入後 `loadSnapshot()` 一次讀取所有我看得到的資料（RLS 會過濾）→ 組成 `PrototypeState`。
2. 一般動作：沿用原本的 action 邏輯在本地先更新（樂觀更新），再把「前後 state 的差異」寫回資料庫（insert／update／delete，依外鍵順序）。
3. RPC 動作（上表）：本地先樂觀更新但不走差異同步，改呼叫 RPC，完成後重新讀取。
4. 失敗：toast 顯示錯誤，重新讀取以伺服器為準。
5. Supabase Realtime：訂閱各表變更 → 防抖後重新讀取，成員狀態、動態即時更新。
6. ID 一律 `crypto.randomUUID()`。
