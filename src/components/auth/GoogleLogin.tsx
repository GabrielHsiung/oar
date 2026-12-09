"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { nativeOAuthAvailable, onSystemBrowserClosed } from "@/lib/native";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/config";
import { startNativeGoogleLogin, type NativeOAuthError } from "./native-oauth";

export const GOOGLE_OFF_MESSAGE = "Google 登入尚未開通，請先用 Email。";
export const GOOGLE_FAILED_MESSAGE = "Google 登入沒有成功，請再試一次或改用 Email。";

/** App 內 Google 登入失敗的說明 */
export const NATIVE_GOOGLE_ERRORS: Record<NativeOAuthError, string> = {
  google_off: GOOGLE_OFF_MESSAGE,
  google_failed: GOOGLE_FAILED_MESSAGE,
  google_verifier: "登入逾時或已經完成過了，請在拍拍 App 裡再按一次 Google 登入。",
};

/** Google 官方四色 G 標誌 */
export function GoogleG({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

/**
 * 先問 Supabase 有沒有開 Google 登入（/auth/v1/settings 是公開端點）。
 * 沒開的話 /authorize 會直接顯示一頁 JSON 錯誤，所以要先擋下來。問不到就照常嘗試。
 */
async function googleEnabled(): Promise<boolean> {
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY } });
    if (!res.ok) return true;
    const json = (await res.json()) as { external?: Record<string, unknown> };
    return json.external?.google !== false;
  } catch {
    return true;
  }
}

/**
 * 大顆白底「使用 Google 帳號登入」按鈕（只在正式模式出現）。
 * 網頁：整頁跳到 Google，回到 /auth/callback。
 * App：用系統瀏覽器登入，回到 app.paipai.social://auth/callback（見 native-oauth.ts）。
 */
export function GoogleLoginButton({ next, onError }: { next: string; onError: (message: string) => void }) {
  const [busy, setBusy] = useState(false);

  // App：使用者自己關掉系統瀏覽器（取消）時，按鈕恢復可按
  useEffect(() => {
    if (!nativeOAuthAvailable()) return;
    let off = () => {};
    let cancelled = false;
    void onSystemBrowserClosed(() => setBusy(false)).then((remove) => {
      if (cancelled) remove();
      else off = remove;
    });
    return () => {
      cancelled = true;
      off();
    };
  }, []);

  const start = async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || busy) return;
    setBusy(true);
    if (!(await googleEnabled())) {
      setBusy(false);
      onError(GOOGLE_OFF_MESSAGE);
      return;
    }
    if (nativeOAuthAvailable()) {
      const err = await startNativeGoogleLogin(next);
      if (err) {
        setBusy(false);
        onError(NATIVE_GOOGLE_ERRORS[err]);
      }
      // 成功時系統瀏覽器已開啟；回到 App 後由登入頁的 useNativeOAuthCallback 完成登入
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}&via=google` },
    });
    if (error) {
      setBusy(false);
      onError(/provider is not enabled|unsupported provider/i.test(error.message) ? GOOGLE_OFF_MESSAGE : GOOGLE_FAILED_MESSAGE);
    }
    // 成功時瀏覽器會跳到 Google，保持 busy
  };

  return (
    <button
      type="button"
      onClick={() => void start()}
      disabled={busy}
      className="inline-flex h-14 w-full items-center justify-center gap-3 rounded-2xl bg-white text-base font-semibold text-ink-900 shadow-[var(--shadow-card)] ring-1 ring-line transition-transform select-none active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sea-500 disabled:opacity-60"
    >
      {busy ? <Loader2 size={22} className="animate-spin text-ink-500" aria-hidden /> : <GoogleG />}
      {busy ? "前往 Google…" : "使用 Google 帳號登入"}
    </button>
  );
}
