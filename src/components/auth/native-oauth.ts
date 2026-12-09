"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  closeSystemBrowser,
  listenNativeAuthCallback,
  NATIVE_AUTH_CALLBACK,
  nativeOAuthAvailable,
  openSystemBrowser,
} from "@/lib/native";
import { needsWelcome, welcomeHref } from "./needs-welcome";
import { safeNextPath } from "./next-path";
import { syncOAuthName } from "./oauth-name";

/**
 * App 內的 Google 登入（Google 不允許在內嵌 WebView 登入，所以改走系統瀏覽器）：
 *
 * 1. WebView 裡呼叫 signInWithOAuth（skipBrowserRedirect）→ PKCE 的 code_verifier 存在 WebView 的 cookie
 * 2. 用系統瀏覽器（Custom Tab／SFSafariViewController）開 Google 登入頁
 * 3. Supabase 轉址到 app.paipai.social://auth/callback?code=... → 系統把 App 叫回前景（appUrlOpen）
 * 4. 回到 WebView 用同一個 client 的 code_verifier 呼叫 exchangeCodeForSession(code)
 */

const PENDING_KEY = "paipai:native-oauth";

type Pending = { next: string; flowId?: string | null };

function savePending(p: Pending) {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(p));
  } catch {
    // 存不了就用預設去處
  }
}

function takePending(): Pending | null {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    localStorage.removeItem(PENDING_KEY);
    return raw ? (JSON.parse(raw) as Pending) : null;
  } catch {
    return null;
  }
}

export type NativeOAuthError = "google_off" | "google_failed" | "google_verifier";

/** 開系統瀏覽器做 Google 登入。成功開啟回傳 null，否則回傳錯誤種類。 */
export async function startNativeGoogleLogin(next: string): Promise<NativeOAuthError | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase || !nativeOAuthAvailable()) return "google_failed";
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: NATIVE_AUTH_CALLBACK, skipBrowserRedirect: true },
  });
  if (error || !data?.url) {
    return error && /provider is not enabled|unsupported provider/i.test(error.message) ? "google_off" : "google_failed";
  }
  savePending({ next, flowId: data.flowId ?? null });
  try {
    await openSystemBrowser(data.url);
    return null;
  } catch {
    return "google_failed";
  }
}

/**
 * App 內「連結 Google」（設定 › 登入方式）：跟登入一樣走系統瀏覽器，
 * 回來後同一個 completeNativeOAuth 換 session，再回到 next。
 * 回傳 null＝已開啟瀏覽器；字串＝錯誤訊息代碼。
 */
export async function startNativeGoogleLink(next: string): Promise<NativeOAuthError | "manual_off" | "already" | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase || !nativeOAuthAvailable()) return "google_failed";
  const { data, error } = await supabase.auth.linkIdentity({
    provider: "google",
    options: { redirectTo: NATIVE_AUTH_CALLBACK, skipBrowserRedirect: true },
  });
  if (error || !data?.url) return linkErrorKind(error?.message);
  savePending({ next });
  try {
    await openSystemBrowser(data.url);
    return null;
  } catch {
    return "google_failed";
  }
}

/** linkIdentity 錯誤分類 */
export function linkErrorKind(message?: string): NativeOAuthError | "manual_off" | "already" {
  const m = message ?? "";
  if (/manual linking/i.test(m)) return "manual_off";
  if (/already|exists/i.test(m)) return "already";
  if (/provider is not enabled|unsupported provider/i.test(m)) return "google_off";
  return "google_failed";
}

/** 處理 app.paipai.social://auth/callback?...，成功時整頁導向登入後的頁面 */
async function completeNativeOAuth(url: URL): Promise<NativeOAuthError | null> {
  await closeSystemBrowser();
  const supabase = getSupabaseBrowserClient();
  const pending = takePending();
  const next = safeNextPath(pending?.next);
  if (!supabase) return "google_failed";

  // 錯誤可能在 query 或 hash（#error=...）
  const params = new URLSearchParams(url.search);
  new URLSearchParams(url.hash.replace(/^#/, "")).forEach((v, k) => {
    if (!params.has(k)) params.set(k, v);
  });
  if (params.get("error") || params.get("error_code")) {
    const desc = params.get("error_description") ?? "";
    return /provider is not enabled|unsupported provider/i.test(desc) ? "google_off" : "google_failed";
  }

  const code = params.get("code");
  if (!code) return "google_failed";
  const flowId = pending?.flowId ?? params.get("sb_flow_id");
  const { data, error } = await supabase.auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined);
  if (error || !data.user) {
    return error && /verifier/i.test(error.message) ? "google_verifier" : "google_failed";
  }

  // 第一次用 Google：把預設的 Email 前綴名稱換成 Google 帳號的名字（與網頁版 /auth/callback 相同）
  await syncOAuthName(supabase, data.user).catch(() => undefined);
  const target = (await needsWelcome(supabase, data.user).catch(() => false)) ? welcomeHref(next) : next;
  // 整頁載入，讓資料層與伺服器端（middleware）用新的登入 cookie 重新初始化
  window.location.assign(target);
  return null;
}

/**
 * 在登入頁掛上「Google 登入回到 App」的監聽。
 * 回傳 completing（正在完成登入，可顯示「登入中…」）。失敗時呼叫 onError。
 */
export function useNativeOAuthCallback(onError: (error: NativeOAuthError) => void): boolean {
  const [completing, setCompleting] = useState(false);

  useEffect(() => {
    let off = () => {};
    let cancelled = false;
    void listenNativeAuthCallback((url) => {
      setCompleting(true);
      void completeNativeOAuth(url).then((err) => {
        if (err) {
          setCompleting(false);
          onError(err);
        }
      });
    }).then((remove) => {
      if (cancelled) remove();
      else off = remove;
    });
    return () => {
      cancelled = true;
      off();
    };
    // onError 只在失敗時呼叫；不要因為父元件重新渲染而重新註冊監聽
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return completing;
}
