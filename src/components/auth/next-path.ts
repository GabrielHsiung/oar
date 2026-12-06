/** 登入後預設去處（v8：打開就是快門頁） */
export const DEFAULT_AFTER_LOGIN = "/snap";

/**
 * 只允許站內相對路徑（防止開放重導向）：
 * 必須以單一 "/" 開頭，不能是 "//"、"/\"，不能含控制字元，也不能指回登入流程本身。
 */
export function safeNextPath(raw: string | null | undefined, fallback = DEFAULT_AFTER_LOGIN): string {
  if (!raw) return fallback;
  const next = raw.trim();
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f\\]/.test(next)) return fallback;
  try {
    const url = new URL(next, "http://oar.local");
    if (url.origin !== "http://oar.local") return fallback;
    if (url.pathname === "/login" || url.pathname.startsWith("/auth/")) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
