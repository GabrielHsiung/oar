import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/components/auth/next-path";
import { needsWelcome, welcomeHref } from "@/components/auth/needs-welcome";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const OTP_TYPES: EmailOtpType[] = ["email", "magiclink", "signup", "invite", "recovery", "email_change"];

const NO_STORE = { "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0" };

/**
 * 信中登入連結回來的地方。支援兩種格式：
 * - PKCE：`?code=...`（Supabase 預設範本；必須在同一個瀏覽器開啟）
 * - token hash：`?token_hash=...&type=email`（自訂範本；換瀏覽器開也能用）
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNextPath(searchParams.get("next"));

  const fail = (code: string) => {
    const url = new URL("/login", origin);
    url.searchParams.set("error", code);
    if (next !== "/rooms") url.searchParams.set("next", next);
    return NextResponse.redirect(url, { headers: NO_STORE });
  };

  const supabase = await getSupabaseServerClient();
  if (!supabase) return NextResponse.redirect(new URL("/login", origin));

  // Supabase 在連結失效時會帶 error / error_code 回來
  if (searchParams.get("error") || searchParams.get("error_code")) {
    return fail(searchParams.get("error_code") === "otp_expired" ? "link_expired" : "link_invalid");
  }

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    // 最常見：在不同瀏覽器開啟，找不到 code verifier
    if (error) return fail(/verifier/i.test(error.message) ? "other_browser" : "link_invalid");
  } else if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error) return fail(error.code === "otp_expired" ? "link_expired" : "link_invalid");
  } else {
    return fail("link_invalid");
  }

  const { data } = await supabase.auth.getUser();
  if (!data.user) return fail("link_invalid");

  const target = (await needsWelcome(supabase, data.user)) ? welcomeHref(next) : next;
  return NextResponse.redirect(new URL(target, origin), { headers: NO_STORE });
}
