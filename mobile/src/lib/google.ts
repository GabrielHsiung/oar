import * as WebBrowser from "expo-web-browser";
import { syncOAuthName } from "@paipai/core/auth/oauth-name";
import { AUTH_CALLBACK, SUPABASE_KEY, SUPABASE_URL } from "./env";
import { supabase } from "./supabase";
import { tr } from "@/i18n";

// iOS：登入頁關掉後把結果交回 App
WebBrowser.maybeCompleteAuthSession();

export type GoogleResult = { ok: true } | { ok: false; cancelled?: boolean; message?: string };

export const GOOGLE_OFF_MESSAGE = () => tr("auth.googleSignInIsntAvailable");
export const GOOGLE_FAILED_MESSAGE = () => tr("auth.googleSignInDidntWork");

/** 有沒有 Google 登入進行中（app/auth/callback.tsx 用來避免同一個 code 換兩次） */
let inFlight = false;
export const googleInFlight = () => inFlight;

/** 先問 Supabase 有沒有開 Google（公開端點）；問不到就照常嘗試（和網頁版相同） */
async function googleEnabled(): Promise<boolean> {
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } });
    if (!res.ok) return true;
    const json = (await res.json()) as { external?: Record<string, unknown> };
    return json.external?.google !== false;
  } catch {
    return true;
  }
}

/** 從回 App 的網址拿出 code（PKCE）或錯誤 */
export function parseCallback(url: string): { code: string | null; error: string | null } {
  try {
    const u = new URL(url);
    const hash = new URLSearchParams(u.hash.replace(/^#/, ""));
    return {
      code: u.searchParams.get("code"),
      error: u.searchParams.get("error_description") ?? u.searchParams.get("error") ?? hash.get("error_description"),
    };
  } catch {
    return { code: null, error: "bad_url" };
  }
}

/**
 * Google 登入（PKCE）：
 * 1. signInWithOAuth（skipBrowserRedirect）拿到授權網址，code verifier 存在 AsyncStorage
 * 2. 系統瀏覽器（Chrome Custom Tab／ASWebAuthenticationSession）登入，回到 app.paipai.social://auth/callback?code=…
 * 3. exchangeCodeForSession 換成登入狀態
 */
export async function signInWithGoogle(): Promise<GoogleResult> {
  if (inFlight) return { ok: false, cancelled: true };
  inFlight = true;
  try {
    if (!(await googleEnabled())) return { ok: false, message: GOOGLE_OFF_MESSAGE() };
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: AUTH_CALLBACK, skipBrowserRedirect: true, queryParams: { prompt: "select_account" } },
    });
    if (error || !data.url) {
      return { ok: false, message: /provider is not enabled|unsupported provider/i.test(error?.message ?? "") ? GOOGLE_OFF_MESSAGE() : GOOGLE_FAILED_MESSAGE() };
    }
    const res = await WebBrowser.openAuthSessionAsync(data.url, AUTH_CALLBACK, { showInRecents: true, preferEphemeralSession: false });
    if (res.type !== "success") return { ok: false, cancelled: true };
    const { code, error: cbError } = parseCallback(res.url);
    if (!code) return { ok: false, message: cbError ? GOOGLE_FAILED_MESSAGE() : GOOGLE_FAILED_MESSAGE() };
    const { data: done, error: exErr } = await supabase.auth.exchangeCodeForSession(code);
    if (exErr || !done.user) {
      // 可能已經被 auth/callback 換過了：有 session 就算成功
      const { data: s } = await supabase.auth.getSession();
      return s.session ? { ok: true } : { ok: false, message: GOOGLE_FAILED_MESSAGE() };
    }
    // 第一次用 Google：名稱還是 Email 前綴時換成 Google 的名字（失敗不擋）
    void syncOAuthName(supabase, done.user).catch(() => undefined);
    return { ok: true };
  } catch {
    return { ok: false, message: GOOGLE_FAILED_MESSAGE() };
  } finally {
    inFlight = false;
  }
}
