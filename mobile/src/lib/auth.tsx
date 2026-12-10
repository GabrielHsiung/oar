import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { setUserTimeZone } from "@paipai/core/dates";
import { unregisterForSignOut } from "./push";
import { supabase } from "./supabase";
import { storage } from "./storage";

interface AuthState {
  /** 讀完本機登入狀態了沒（讀完才關 Splash） */
  ready: boolean;
  session: Session | null;
  userId: string | null;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({ ready: false, session: null, userId: null, signOut: async () => {} });

/** 登入狀態：啟動時讀 AsyncStorage 裡的 session，之後跟著 Supabase 的登入事件更新 */
export function AuthProvider({ children }: { children: ReactNode }) {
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

export function useAuth(): AuthState {
  return useContext(AuthContext);
}
