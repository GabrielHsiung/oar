import type { SupabaseClient, User } from "@supabase/supabase-js";

const MAX_NAME = 30;

/** Google 等 OAuth 帳號的名字（user_metadata.full_name／name），沒有回傳 null */
export function oauthName(user: User): string | null {
  const meta = (user.user_metadata ?? {}) as { full_name?: unknown; name?: unknown };
  for (const v of [meta.full_name, meta.name]) {
    if (typeof v === "string" && v.trim()) return v.trim().slice(0, MAX_NAME);
  }
  return null;
}

/** 預設名稱＝Email 前綴（資料庫 trigger handle_new_user 的規則） */
export function emailPrefix(user: User): string {
  return (user.email ?? "").split("@")[0].slice(0, MAX_NAME);
}

/**
 * 第一次用 Google 登入：profile 的名稱還是 Email 前綴時，換成 Google 帳號的名字。
 * 使用者自己改過名稱就不動。失敗不擋登入。
 */
export async function syncOAuthName(supabase: SupabaseClient, user: User): Promise<void> {
  const name = oauthName(user);
  if (!name) return;
  const { data, error } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
  if (error || !data) return;
  const prefix = emailPrefix(user);
  if (data.display_name !== prefix || data.display_name === name) return;
  await supabase.from("profiles").update({ display_name: name }).eq("id", user.id);
}
