import { supabase } from "./supabase";
import { tr } from "@/i18n";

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
  if (err.status === 429 || /rate limit|security purposes/i.test(err.message)) return tr("auth.tooManyEmailsSentPlease");
  if (/invalid/i.test(err.message) && /email/i.test(err.message)) return tr("auth.thisEmailCantBeUsed");
  if (/network|fetch/i.test(err.message)) return tr("auth.theConnectionIsABit");
  return tr("auth.couldntSendPleaseTryAgain");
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
  if (token.length !== 6) return tr("auth.enterThe6DigitCode2");
  try {
    const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
    if (error || !data.user) {
      return error?.code === "otp_expired" ? tr("auth.thatCodeIsWrongOr") : tr("auth.verificationFailedPleaseCheckThe");
    }
    return null;
  } catch {
    return tr("auth.theConnectionIsABit");
  }
}
