import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_AFTER_LOGIN, safeNextPath } from "@/components/auth/next-path";
import { needsWelcome, welcomeHref } from "@/components/auth/needs-welcome";
import { syncOAuthName } from "@/components/auth/oauth-name";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const OTP_TYPES: EmailOtpType[] = ["email", "magiclink", "signup", "invite", "recovery", "email_change"];

const NO_STORE = { "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0" };

/**
 * 登入回來的地方。支援：
 * - PKCE：`?code=...`（Email 連結的 Supabase 預設範本、Google OAuth；必須在同一個瀏覽器）
 * - token hash：`?token_hash=...&type=email`（自訂範本；換瀏覽器開也能用）
 * Google 登入會多帶 `via=google`，失敗時顯示 Google 專用的說明。
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNextPath(searchParams.get("next"));
  const viaGoogle = searchParams.get("via") === "google";
  // 設定 › 登入方式「連結 Google」回來：失敗回設定頁顯示原因，不要丟去登入頁
  const linking = searchParams.get("link") === "google";

  const fail = (code: string) => {
    if (linking) {
      const back = new URL("/me/account", origin);
      back.searchParams.set("error", code);
      return NextResponse.redirect(back, { headers: NO_STORE });
    }
    const url = new URL("/login", origin);
    url.searchParams.set("error", code);
    if (next !== DEFAULT_AFTER_LOGIN) url.searchParams.set("next", next);
    return NextResponse.redirect(url, { headers: NO_STORE });
  };

  const supabase = await getSupabaseServerClient();
  if (!supabase) return NextResponse.redirect(new URL("/login", origin));

  // Supabase 在連結失效時會帶 error / error_code 回來
  if (searchParams.get("error") || searchParams.get("error_code")) {
    const desc = searchParams.get("error_description") ?? "";
    if (linking && /already|exists/i.test(desc)) return fail("already");
    if (/provider is not enabled|unsupported provider/i.test(desc)) return fail("google_off");
    if (viaGoogle) return fail("google_failed");
    return fail(searchParams.get("error_code") === "otp_expired" ? "link_expired" : "link_invalid");
  }

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    // 最常見：在不同瀏覽器開啟，找不到 code verifier
    if (error) {
      if (viaGoogle) return fail("google_failed");
      return fail(/verifier/i.test(error.message) ? "other_browser" : "link_invalid");
    }
  } else if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error) return fail(error.code === "otp_expired" ? "link_expired" : "link_invalid");
  } else {
    return fail("link_invalid");
  }

  const { data } = await supabase.auth.getUser();
  if (!data.user) return fail(viaGoogle ? "google_failed" : "link_invalid");

  // Google 第一次登入：把預設的 Email 前綴名稱換成 Google 帳號的名字
  await syncOAuthName(supabase, data.user).catch(() => undefined);

  const target = (await needsWelcome(supabase, data.user)) ? welcomeHref(next) : next;
  return NextResponse.redirect(new URL(target, origin), { headers: NO_STORE });
}
