import type { SupabaseClient, User } from "@supabase/supabase-js";
import { emailPrefix, oauthName } from "./oauth-name";

/**
 * 第一次登入要不要先去 /welcome 設定名稱：
 * user_metadata 還沒有 display_name（沒設定過）、也沒有 Google 帳號的名字（full_name／name），
 * 且 profile 的名稱仍是預設的 Email 前綴。讀取失敗時不擋路（回 false）。
 */
export async function needsWelcome(supabase: SupabaseClient, user: User): Promise<boolean> {
  const meta = user.user_metadata as { display_name?: unknown } | undefined;
  if (typeof meta?.display_name === "string" && meta.display_name.trim()) return false;
  if (oauthName(user)) return false;

  const { data, error } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
  if (error) return false;
  if (!data) return true;

  const prefix = emailPrefix(user);
  return !prefix || data.display_name === prefix;
}

/** 組出 /welcome?next=... */
export function welcomeHref(next: string): string {
  return `/welcome?next=${encodeURIComponent(next)}`;
}
