/**
 * App 裡的小工具同步（掛在 app/_layout.tsx 的 DataProvider 裡；不畫任何東西）。
 *
 * - state／時鐘偏差／登入狀態變了 → 1.5 秒後（debounce）發佈一次；內容沒變就不寫（sync.ts 比對簽名）。
 * - App 到背景 → 立刻強制重畫（使用者回到桌面時，「3 分鐘前」與計時狀態是新的）。
 * - 登出 → 小工具變成「打開拍拍」，縮圖刪掉。
 * - 第一次登入、還沒讀到資料（state === null）時不發佈（避免把小工具洗成空的）。
 */
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { useData } from "@/data/store";
import { useAuth } from "@/lib/auth";
import { publishFromState } from "./sync";

const DEBOUNCE_MS = 1500;

export function WidgetSync() {
  const { ready, userId } = useAuth();
  const state = useData((s) => s.state);
  const offset = useData((s) => s.sync.clockOffsetMs);
  const latest = useRef({ state, signedIn: !!userId, offset });
  latest.current = { state: state && state.currentUserId === userId ? state : null, signedIn: !!userId, offset };

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      const l = latest.current;
      void publishFromState(l.state, l.signedIn, l.offset);
    }, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [ready, userId, state, offset]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      if (next !== "background" || !ready) return;
      const l = latest.current;
      void publishFromState(l.state, l.signedIn, l.offset, true);
    });
    return () => sub.remove();
  }, [ready]);

  return null;
}
