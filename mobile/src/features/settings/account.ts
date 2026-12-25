/**
 * 設定 › 登入方式：Email ＋ 連結／解除 Google（和網頁 /me/account 同一套規則）。
 * 連結走 PKCE：linkIdentity（skipBrowserRedirect）拿授權網址 → 系統瀏覽器 → 回到
 * app.paipai.social://auth/callback?code=… → exchangeCodeForSession(code) 完成連結。
 * 至少要留一種登入方式，所以只剩 Google 時不能解除。
 */
import { Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";
import type { UserIdentity } from "@supabase/supabase-js";
import { AUTH_CALLBACK } from "@/lib/env";
import { parseCallback } from "@/lib/google";
import { supabase } from "@/lib/supabase";
import { localized, tr } from "@/i18n";

export const LINK_ERRORS = localized(() => ({
  manual_off: tr("settings.googleLinkingIsntAvailableYet"),
  already: tr("settings.thisGoogleAccountIsAlready"),
  google_off: tr("settings.googleSignInIsntTurned"),
  google_failed: tr("settings.couldntLinkGiveItAnother"),
  offline: tr("settings.noInternetRightNowTry"),
} as const));
export type LinkError = keyof typeof LINK_ERRORS;

export function linkErrorKind(message?: string | null): LinkError {
  const m = message ?? "";
  if (/manual linking/i.test(m)) return "manual_off";
  if (/already|exists|identity_already/i.test(m)) return "already";
  if (/provider is not enabled|unsupported provider/i.test(m)) return "google_off";
  if (/network|fetch/i.test(m)) return "offline";
  return "google_failed";
}

export interface Identities {
  email: string | null;
  list: UserIdentity[];
}

export async function loadIdentities(): Promise<Identities | null> {
  try {
    const [{ data: u }, { data: i, error }] = await Promise.all([supabase.auth.getUser(), supabase.auth.getUserIdentities()]);
    if (error && !u.user) return null;
    return { email: u.user?.email ?? null, list: i?.identities ?? u.user?.identities ?? [] };
  } catch {
    return null;
  }
}

export type LinkResult = { ok: true } | { ok: false; cancelled?: boolean; error?: LinkError };

let linking = false;

export async function linkGoogle(): Promise<LinkResult> {
  if (linking) return { ok: false, cancelled: true };
  linking = true;
  try {
    if (Platform.OS === "web") {
      // 網頁版：整頁轉到 Google，回到 /auth/callback 換 session（見 lib/google.ts 的 signInWithGoogleWeb）
      const { error } = await supabase.auth.linkIdentity({
        provider: "google",
        options: { redirectTo: AUTH_CALLBACK, queryParams: { prompt: "select_account" } },
      });
      if (error) return { ok: false, error: linkErrorKind(error.message) };
      await new Promise((r) => setTimeout(r, 10_000));
      return { ok: false, cancelled: true };
    }
    const { data, error } = await supabase.auth.linkIdentity({
      provider: "google",
      options: { redirectTo: AUTH_CALLBACK, skipBrowserRedirect: true, queryParams: { prompt: "select_account" } },
    });
    if (error || !data?.url) return { ok: false, error: linkErrorKind(error?.message) };
    const res = await WebBrowser.openAuthSessionAsync(data.url, AUTH_CALLBACK, { showInRecents: true, preferEphemeralSession: false });
    if (res.type !== "success") return { ok: false, cancelled: true };
    const { code, error: cbError } = parseCallback(res.url);
    if (!code) return { ok: false, error: linkErrorKind(cbError) };
    const { error: exErr } = await supabase.auth.exchangeCodeForSession(code);
    if (exErr) return { ok: false, error: linkErrorKind(exErr.message) };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: linkErrorKind(e instanceof Error ? e.message : null) };
  } finally {
    linking = false;
  }
}

export async function unlinkGoogle(identity: UserIdentity): Promise<boolean> {
  try {
    const { error } = await supabase.auth.unlinkIdentity(identity);
    if (error) return false;
    // 讓 session 裡的 user.identities 也更新
    await supabase.auth.refreshSession().catch(() => undefined);
    return true;
  } catch {
    return false;
  }
}
