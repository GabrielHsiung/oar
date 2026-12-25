import { Platform } from "react-native";

/**
 * App 的公開設定（mobile/.env，打包時由 Expo 內嵌）。
 * SUPABASE_KEY 是 publishable key（網頁版也公開在瀏覽器裡），可以放進 App。
 */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? "";
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

/**
 * Google 登入回 App 的網址（Supabase Redirect URLs 要有這一條；和 Capacitor 版相同）。
 * 網頁版（docs/APP-WEB.md）：回到目前網站的 /auth/callback（每個網域都要加進 Supabase Redirect URLs）。
 */
export const AUTH_CALLBACK =
  Platform.OS === "web" && typeof window !== "undefined" ? `${window.location.origin}/auth/callback` : "app.paipai.social://auth/callback";
