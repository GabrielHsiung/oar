import { supabase } from "./supabase";

/**
 * Email 驗證碼登入（和網頁版同一個 Supabase 流程）：
 * signInWithOtp（寄 6 位數驗證碼）→ verifyOtp({ type: "email" })。
 * 不放 emailRedirectTo：App 只用驗證碼（信裡的連結在電腦上點也能登入網頁版）。
 */
export const RESEND_SECONDS = 60;

/** 上次寄信的時間（登入頁 → 驗證頁共用，換頁回來倒數不會重置） */
const sentAt = new Map<string, number>();
export const lastSentAt = (email: string) => sentAt.get(email) ?? 0;

export function sendErrorMessage(err: { status?: number; message: string }): string {
  if (err.status === 429 || /rate limit|security purposes/i.test(err.message)) return "寄信太頻繁了，請稍等一分鐘再試。";
  if (/invalid/i.test(err.message) && /email/i.test(err.message)) return "這個 Email 無法使用，請確認是否輸入正確。";
  if (/network|fetch/i.test(err.message)) return "網路不太穩，請再試一次。";
  return "寄送失敗，請稍後再試。";
}

export async function sendCode(email: string): Promise<string | null> {
  try {
    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    if (error) return sendErrorMessage(error);
    sentAt.set(email, Date.now());
    return null;
  } catch (e) {
    return sendErrorMessage({ message: String(e) });
  }
}

export async function verifyCode(email: string, raw: string): Promise<string | null> {
  const token = raw.replace(/\D/g, "");
  if (token.length !== 6) return "請輸入信中的 6 位數驗證碼。";
  try {
    const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
    if (error || !data.user) {
      return error?.code === "otp_expired" ? "驗證碼錯誤或已過期，請再確認一次，或重新寄送。" : "驗證失敗，請再確認一次驗證碼。";
    }
    return null;
  } catch {
    return "網路不太穩，請再試一次。";
  }
}
