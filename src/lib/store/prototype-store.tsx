"use client";

/**
 * 資料層（雙模式，見 docs/PHASE2.md）
 * - 示範模式（沒有 Supabase 環境變數）：Phase 1 行為不變，資料存在瀏覽器 localStorage。
 * - 正式模式：登入後從 Supabase 讀取；動作先樂觀更新，再寫回資料庫（live-sync.ts）。
 * 頁面只透過 usePrototype() 取用，不分模式。
 */
import { Mascot } from "@/components/brand/Mascot";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { setUserTimeZone } from "../dates";
import { createSeed, SEED_VERSION } from "../mock/seed";
import { isSupabaseConfigured } from "../supabase/config";
import { getSupabaseBrowserClient } from "../supabase/client";
import type { PrototypeState } from "../types";
import { buildBaseActions, demoBuildOptions, type PrototypeActions } from "./actions";
import { buildLiveActions, LiveSync } from "./live-sync";

export type { CreateRoomInput, JoinResult, NewTaskInput, PrototypeActions, Result } from "./actions";

const STORAGE_KEY = "oar-prototype";

export type DataMode = "demo" | "live";

/** 目前的資料模式（建置時決定）；不需要在 Provider 裡也能用 */
export const DATA_MODE: DataMode = isSupabaseConfigured ? "live" : "demo";

export interface SyncErrorInfo {
  /** 每次錯誤不同，SyncErrorToast 用來避免重複顯示 */
  id: number;
  message: string;
}

interface Ctx {
  state: PrototypeState;
  actions: PrototypeActions;
  /** demo = localStorage 示範資料；live = Supabase */
  mode: DataMode;
  /** 正式模式第一次讀取或換使用者時為 true */
  loading: boolean;
  /** 示範模式永遠 true */
  signedIn: boolean;
  /** 最近一次同步失敗（正式模式）；由 SyncErrorToast 顯示 */
  syncError: SyncErrorInfo | null;
  /** 下拉更新：正式模式整份重讀；示範模式重讀 localStorage（假裝等一下）。最多等 8 秒 */
  refresh: () => Promise<void>;
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const PrototypeContext = createContext<Ctx | null>(null);

function load(): PrototypeState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PrototypeState;
      // v14 之前存的示範資料沒有封鎖／檢舉欄位：補上空的就好，不用重設
      if (parsed.version === SEED_VERSION) return { ...parsed, blocks: parsed.blocks ?? [], reports: parsed.reports ?? [], hiddenUserIds: parsed.hiddenUserIds ?? [] };
    }
  } catch {
    /* 壞掉的資料直接重建 */
  }
  return createSeed();
}

/** 「今天」依我設定的時區（profiles.timezone；null＝裝置）：在畫面拿到新 state 之前先設好 */
function syncTimeZone(state: PrototypeState) {
  setUserTimeZone(state.profiles.find((p) => p.id === state.currentUserId)?.timezone ?? null);
}

function Loading() {
  // 只有第一次（沒有快取）會看到：跟 App 啟動畫面一樣的海豹，而不是一行「載入中」
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-mist" aria-busy="true" aria-label="載入中">
      <Mascot mood="happy" size={96} />
    </div>
  );
}

export function PrototypeProvider({ children }: { children: React.ReactNode }) {
  return isSupabaseConfigured ? <LiveProvider>{children}</LiveProvider> : <DemoProvider>{children}</DemoProvider>;
}

/* ───────── 示範模式（Phase 1 原樣） ───────── */

function DemoProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PrototypeState | null>(null);
  // localStorage 滿了（示範照片存成 data URL，大約幾十張就會滿）：提醒一次，不然重新整理後變更會默默不見
  const [storageError, setStorageError] = useState<SyncErrorInfo | null>(null);
  const warned = useRef(false);
  // 同步讀取最新 state，讓 action 能回傳驗證結果
  const ref = useRef<PrototypeState | null>(null);

  useEffect(() => {
    const s = load();
    ref.current = s;
    setState(s);
  }, []);

  // 其他分頁改了資料時同步（模擬即時）
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      const s = JSON.parse(e.newValue) as PrototypeState;
      ref.current = s;
      setState(s);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const commit = useCallback((next: PrototypeState) => {
    ref.current = next;
    setState(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // 容量滿了就只留在記憶體
      if (!warned.current) {
        warned.current = true;
        setStorageError({ id: Date.now(), message: "示範資料的儲存空間滿了（照片太多），之後的變更重新整理就會不見。可以到「我」重設示範資料。" });
      }
    }
  }, []);

  const actions = useMemo<PrototypeActions>(() => {
    const base = buildBaseActions(() => ref.current!, commit, demoBuildOptions);
    return {
      ...base,
      joinRoom: (code) => {
        const res = base.joinRoom(code);
        const roomName = res.ok && res.roomId ? ref.current?.rooms.find((r) => r.id === res.roomId)?.name : undefined;
        return Promise.resolve({ ...res, roomName });
      },
      resetPrototype() {
        commit(createSeed());
      },
      // 示範模式沒有帳號：「刪除帳號」＝清掉這個瀏覽器裡的示範資料、回到一開始
      async deleteAccount() {
        commit(createSeed());
        try {
          localStorage.removeItem("oar-feedback");
        } catch {
          /* ignore */
        }
        return { ok: true };
      },
    };
  }, [commit]);

  const refresh = useCallback(async () => {
    await wait(700);
    const s = load();
    ref.current = s;
    setState(s);
  }, []);

  const value = useMemo<Ctx | null>(() => {
    if (!state) return null;
    syncTimeZone(state);
    return { state, actions, mode: "demo", loading: false, signedIn: true, syncError: storageError, refresh };
  }, [state, actions, storageError, refresh]);

  if (!value) return <Loading />;
  return <PrototypeContext.Provider value={value}>{children}</PrototypeContext.Provider>;
}

/* ───────── 正式模式（Supabase） ───────── */

function LiveProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PrototypeState | null>(null);
  const [status, setStatus] = useState({ loading: true, signedIn: false });
  const [syncError, setSyncError] = useState<SyncErrorInfo | null>(null);

  const [engine] = useState(
    () =>
      new LiveSync(getSupabaseBrowserClient()!, {
        onState: setState,
        onStatus: setStatus,
        onError: (message) => setSyncError({ id: Date.now() + Math.random(), message }),
      }),
  );

  // 登入狀態：INITIAL_SESSION / SIGNED_IN / SIGNED_OUT…（同一個人的 TOKEN_REFRESHED 會被忽略）
  useEffect(() => {
    const { data } = engine.client.auth.onAuthStateChange((_event, session) => {
      const userId = session?.user?.id ?? null;
      // 不要在 callback 裡直接呼叫 Supabase（官方建議延後，避免鎖死）
      setTimeout(() => engine.setUser(userId), 0);
    });
    return () => {
      data.subscription.unsubscribe();
      engine.dispose();
    };
  }, [engine]);

  // 回到前景時重新讀取
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") engine.requestReload(0);
    };
    // 網路恢復（出捷運、關飛航模式）：馬上整份重讀
    const onOnline = () => engine.requestReload(0);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
  }, [engine]);

  const actions = useMemo(() => buildLiveActions(engine), [engine]);

  // 至少轉一下（太快收回看起來像沒做事），最多等 8 秒（沒網路時不要卡住）
  const refresh = useCallback(
    () => Promise.all([Promise.race([engine.reloadNow().catch(() => {}), wait(8000)]), wait(500)]).then(() => {}),
    [engine],
  );

  const value = useMemo<Ctx | null>(() => {
    if (!state) return null;
    syncTimeZone(state);
    return { state, actions, mode: "live", loading: status.loading, signedIn: status.signedIn, syncError, refresh };
  }, [state, actions, status, syncError, refresh]);

  if (!value) return <Loading />;
  return <PrototypeContext.Provider value={value}>{children}</PrototypeContext.Provider>;
}

export function usePrototype(): Ctx {
  const ctx = useContext(PrototypeContext);
  if (!ctx) throw new Error("usePrototype 必須在 <PrototypeProvider> 裡使用");
  return ctx;
}
