import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { setUserTimeZone } from "@paipai/core/dates";
import { unregisterForSignOut } from "./push";
import { supabase } from "./supabase";
import { storage } from "./storage";
import { DEMO, DEMO_USER_ID } from "@/data/demo-flag";

interface AuthState {
  /** 讀完本機登入狀態了沒（讀完才關 Splash） */
  ready: boolean;
  session: Session | null;
  userId: string | null;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({ ready: false, session: null, userId: null, signOut: async () => {} });

/** 登入狀態：啟動時讀 AsyncStorage 裡的 session，之後跟著 Supabase 的登入事件更新 */
function LiveAuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    let alive = true;
    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (alive) setSession(data.session);
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setReady(true);
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      ready,
      session,
      userId: session?.user.id ?? null,
      signOut: async () => {
        // 先刪掉這台裝置的推播 token（要登入中才刪得掉自己的；最多等 3 秒）
        await unregisterForSignOut().catch(() => undefined);
        await supabase.auth.signOut().catch(() => undefined);
        // 換帳號不能看到上一個人的快照
        storage.clearAll();
        setUserTimeZone(null);
      },
    }),
    [ready, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * 示範模式（EXPO_PUBLIC_DEMO=1，src/data/demo-flag.ts）：不用登入，永遠是示範資料裡的「我」；
 * 「登出」＝回到全新的示範資料。
 */
const DEMO_AUTH: AuthState = {
  ready: true,
  session: DEMO ? ({ user: { id: DEMO_USER_ID, email: "demo@paipai.app" } } as Session) : null,
  userId: DEMO_USER_ID,
  signOut: async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    if (process.env.EXPO_PUBLIC_DEMO === "1") (require("@/data/demo") as typeof import("@/data/demo")).demo.reset();
  },
};

function DemoAuthProvider({ children }: { children: ReactNode }) {
  return <AuthContext.Provider value={DEMO_AUTH}>{children}</AuthContext.Provider>;
}

export const AuthProvider = DEMO ? DemoAuthProvider : LiveAuthProvider;

export function useAuth(): AuthState {
  return useContext(AuthContext);
}
