import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";
import { timedFetch } from "@/data/clock";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";

/**
 * App 端的 Supabase client（單例）。
 * - 登入狀態存在 AsyncStorage（關掉 App 再開還是登入中）
 * - PKCE：Google 登入回來時用 code 換 session（見 auth/google.ts）
 * - App 在前景時才自動換新 token（官方建議做法）
 * - fetch 包一層：用回應的 Date 標頭估計伺服器時鐘偏差（src/data/clock.ts → sync.clockOffsetMs）
 */
export const supabase: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_KEY, {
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
