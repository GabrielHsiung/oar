import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_AFTER_LOGIN, safeNextPath } from "@/components/auth/next-path";
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/config";

/** 需要登入才能進入的路徑 */
const PROTECTED = [/^\/snap(\/|$)/, /^\/me(\/|$)/, /^\/rooms(\/|$)/, /^\/explore(\/|$)/, /^\/join(\/|$)/, /^\/welcome(\/|$)/, /^\/r\//];

/**
 * 正式模式：刷新 Supabase session cookie，並保護需要登入的頁面。
 * 示範模式（沒有環境變數）：什麼都不做。
 */
export async function middleware(request: NextRequest) {
  if (!isSupabaseConfigured) return NextResponse.next();

  let response = NextResponse.next({ request });
  // token 刷新時要一併帶上的防快取標頭（避免 CDN 把別人的 session 快取起來）
  let cacheHeaders: Record<string, string> = {};

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        cacheHeaders = { ...cacheHeaders, ...headers };
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // 不要在這行和 createServerClient 之間放其他邏輯：getClaims 會驗證並視需要刷新 session。
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  const { pathname, search } = request.nextUrl;

  /** 導向時保留刷新過的 cookie */
  const redirectTo = (url: URL) => {
    const res = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    Object.entries(cacheHeaders).forEach(([k, v]) => res.headers.set(k, v));
    return res;
  };

  if (!signedIn && PROTECTED.some((re) => re.test(pathname))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", pathname + search);
    return redirectTo(url);
  }

  // 已登入打開首頁：直接進快門頁（v8：打開 app 就是拍照）
  if (signedIn && pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = DEFAULT_AFTER_LOGIN;
    url.search = "";
    return redirectTo(url);
  }

  if (signedIn && pathname === "/login") {
    const url = request.nextUrl.clone();
    const next = safeNextPath(request.nextUrl.searchParams.get("next"));
    const target = new URL(next, request.nextUrl.origin);
    url.pathname = target.pathname;
    url.search = target.search;
    return redirectTo(url);
  }

  return response;
}

export const config = {
  matcher: [
    // 排除靜態檔、圖片最佳化、favicon 與常見圖片副檔名
    "/((?!_next/static|_next/image|favicon.ico|\\.well-known/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest)$).*)",
  ],
};
