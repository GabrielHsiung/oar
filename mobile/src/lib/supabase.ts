import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";
import { timedFetch } from "@/data/clock";
import { DEMO } from "@/data/demo-flag";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";

/**
 * App 端的 Supabase client（單例）。
 * - 登入狀態存在 AsyncStorage（關掉 App 再開還是登入中）
 * - PKCE：Google 登入回來時用 code 換 session（見 auth/google.ts）
 * - App 在前景時才自動換新 token（官方建議做法）
 * - fetch 包一層：用回應的 Date 標頭估計伺服器時鐘偏差（src/data/clock.ts → sync.clockOffsetMs）
 * - 示範模式（EXPO_PUBLIC_DEMO=1，src/data/demo-flag.ts）：完全離線，指到連不上的本機位址（任何直接呼叫都立刻失敗＝當作沒網路）
 */
export const supabase: SupabaseClient = createClient(DEMO ? "http://127.0.0.1:9" : SUPABASE_URL, DEMO ? "demo" : SUPABASE_KEY, {
  global: { fetch: timedFetch },
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    flowType: "pkce",
  },
});

if (Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => {
    if (state === "active") supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
