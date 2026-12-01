"use client";

import { MailCheck, Sailboat } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Divider, Page, Panel } from "@/components/ui/Layout";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { EMAIL_RE } from "./email";
import { needsWelcome, welcomeHref } from "./needs-welcome";
import { safeNextPath } from "./next-path";

const RESEND_SECONDS = 60;

/** /login?error=... 的說明文字 */
const URL_ERRORS: Record<string, string> = {
  link_expired: "登入連結已過期，請重新寄一次。",
  link_invalid: "登入連結無效或已經用過了，請重新寄一次。",
  other_browser: "登入連結要在送出 Email 的同一個瀏覽器開啟。也可以重新寄送，改輸入信中的驗證碼。",
};

function sendErrorMessage(err: { status?: number; message: string }): string {
  if (err.status === 429 || /rate limit|security purposes/i.test(err.message)) return "寄信太頻繁了，請稍等一分鐘再試。";
  if (/invalid/i.test(err.message) && /email/i.test(err.message)) return "這個 Email 無法使用，請確認是否輸入正確。";
  return "寄送失敗，請稍後再試。";
}

/** B-2 登入／註冊（正式模式）：Email 登入連結＋6 位數驗證碼備用 */
export function MagicLinkLogin() {
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const urlError = params.get("error");

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();
  const [sending, setSending] = useState(false);
  const [sentAt, setSentAt] = useState<number>();
  const [now, setNow] = useState(() => Date.now());

  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string>();
  const [verifying, setVerifying] = useState(false);

  const remaining = sentAt ? Math.max(0, RESEND_SECONDS - Math.floor((now - sentAt) / 1000)) : 0;

  useEffect(() => {
    if (!remaining) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [remaining]);

  const send = async (address: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || sending || remaining) return;
    setSending(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: address,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    setSending(false);
    if (error) {
      setEmailError(sendErrorMessage(error));
      return;
    }
    const t = Date.now();
    setSentAt(t);
    setNow(t);
    setSentTo(address);
    setCode("");
    setCodeError(undefined);
  };

  const submitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const address = email.trim().toLowerCase();
    if (!EMAIL_RE.test(address)) {
      setEmailError("請輸入有效的 Email，例如 name@example.com。");
      return;
    }
    setEmailError(undefined);
    await send(address);
  };

  const submitCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !sentTo || verifying) return;
    const token = code.replace(/\D/g, "");
    if (token.length !== 6) {
      setCodeError("請輸入信中的 6 位數驗證碼。");
      return;
    }
    setVerifying(true);
    const { data, error } = await supabase.auth.verifyOtp({ email: sentTo, token, type: "email" });
    if (error || !data.user) {
      setVerifying(false);
      setCodeError(
        error?.code === "otp_expired" ? "驗證碼錯誤或已過期，請再確認一次，或重新寄送。" : "驗證失敗，請再確認一次驗證碼。",
      );
      return;
    }
    const target = (await needsWelcome(supabase, data.user)) ? welcomeHref(next) : next;
    // 整頁載入，讓資料層用新的登入狀態重新初始化
    window.location.assign(target);
  };

  return (
    <Page className="flex min-h-dvh flex-col pt-12 pb-10">
      <div className="flex items-center gap-2 text-sea-600">
        <Sailboat size={22} aria-hidden />
        <span className="font-semibold text-ink-900">同航 OAR</span>
      </div>

      <h1 className="mt-8 text-xl font-semibold">登入或註冊</h1>
      <p className="mt-1 text-[15px] leading-relaxed text-ink-700">輸入 Email，我們會寄一封登入連結給你，不需要記密碼。</p>

      {urlError && !sentTo && (
        <p role="alert" className="mt-4 text-[13px] leading-relaxed text-coral-400">
          {URL_ERRORS[urlError] ?? "登入沒有成功，請重新寄一次登入連結。"}
        </p>
      )}

      {!sentTo ? (
        <form onSubmit={submitEmail} noValidate className="mt-6 space-y-4">
          <Field label="Email" htmlFor="email" error={emailError}>
            <Input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(undefined);
              }}
            />
          </Field>
          <Button type="submit" block size="lg" disabled={sending || remaining > 0}>
            {sending ? "寄送中…" : remaining > 0 ? `寄送登入連結（${remaining} 秒後可再寄）` : "寄送登入連結"}
          </Button>
        </form>
      ) : (
        <div className="mt-6">
          <Panel tone="sea" className="flex items-start gap-3">
            <MailCheck size={20} className="mt-0.5 shrink-0 text-sea-600" aria-hidden />
            <div className="text-[15px] leading-relaxed">
              <p className="font-medium">已寄出登入連結，請到信箱點開</p>
              <p className="text-ink-700">
                寄到 <span className="break-all">{sentTo}</span>。沒看到的話，看看垃圾郵件匣。
              </p>
            </div>
          </Panel>

          <Divider className="my-6" />

          <form onSubmit={submitCode} noValidate className="space-y-4">
            <Field
              label="或輸入信中的 6 位數驗證碼"
              hint="在手機上點連結如果開到別的瀏覽器，回到這裡輸入驗證碼也可以登入。"
              htmlFor="otp"
              error={codeError}
            >
              <Input
                id="otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                placeholder="123456"
                className="tabular text-center text-lg tracking-[0.4em]"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                  if (codeError) setCodeError(undefined);
                }}
              />
            </Field>
            <Button type="submit" block size="lg" disabled={verifying}>
              {verifying ? "驗證中…" : "驗證並登入"}
            </Button>
          </form>

          <div className="mt-4 space-y-2">
            {emailError && <p className="text-center text-[13px] text-coral-400">{emailError}</p>}
            <Button variant="ghost" block disabled={sending || remaining > 0} onClick={() => void send(sentTo)}>
              {remaining > 0 ? `重新寄送（${remaining} 秒）` : sending ? "寄送中…" : "重新寄送"}
            </Button>
            <Button
              variant="ghost"
              block
              onClick={() => {
                setSentTo(undefined);
                setEmailError(undefined);
              }}
            >
              換一個 Email
            </Button>
          </div>
        </div>
      )}

      <p className="mt-auto pt-10 text-center text-[13px] leading-relaxed text-ink-500">
        第一次使用會自動建立帳號。
      </p>
    </Page>
  );
}
