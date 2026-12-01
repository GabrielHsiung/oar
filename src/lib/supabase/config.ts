/**
 * 資料模式：有設定 Supabase 環境變數 → 正式模式（登入、資料庫、即時同步）；
 * 沒有 → 示範模式（localStorage 假資料）。部署到 Vercel 沒填變數時，網站仍可示範。
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
