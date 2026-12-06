"use client";

import {
  KeyRound,
  LogIn,
  Mail,
  MailCheck,
  PenLine,
  RotateCw,
  Sailboat,
  Send,
  TriangleAlert,
  UserPlus,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CodeBoxes } from "@/components/entry/CodeBoxes";
import { BigButton, ErrorText, Hero, IconInput } from "@/components/entry/ui";
import { Card, IconTile } from "@/components/ui/App";
import { Page } from "@/components/ui/Layout";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { EMAIL_RE } from "./email";
import { GOOGLE_OFF_MESSAGE, GoogleLoginButton } from "./GoogleLogin";
import { isNativeApp } from "@/lib/native";
import { needsWelcome, welcomeHref } from "./needs-welcome";
import { safeNextPath } from "./next-path";

const RESEND_SECONDS = 60;

/** /login?error=... 的說明文字 */
const URL_ERRORS: Record<string, string> = {
  link_expired: "登入連結已過期，請重新寄一次。",
  link_invalid: "登入連結無效或已經用過了，請重新寄一次。",
  other_browser:
    "登入連結要在送出 Email 的同一個瀏覽器開啟。也可以重新寄送，改輸入信中的驗證碼。",
  google_off: GOOGLE_OFF_MESSAGE,
  google_failed: "Google 登入沒有完成，請再試一次或改用 Email。",
};

function sendErrorMessage(err: { status?: number; message: string }): string {
  if (err.status === 429 || /rate limit|security purposes/i.test(err.message))
    return "寄信太頻繁了，請稍等一分鐘再試。";
  if (/invalid/i.test(err.message) && /email/i.test(err.message))
    return "這個 Email 無法使用，請確認是否輸入正確。";
  return "寄送失敗，請稍後再試。";
}

/** B-2 登入／註冊（正式模式）：Google 帳號，或 Email 登入連結＋6 位數驗證碼備用 */
export function MagicLinkLogin() {
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const urlError = params.get("error");

  const [email, setEmail] = useState("");
  const [native, setNative] = useState(false);
  useEffect(() => setNative(isNativeApp()), []);
  const [emailError, setEmailError] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();
  const [sending, setSending] = useState(false);
  const [sentAt, setSentAt] = useState<number>();
  const [now, setNow] = useState(() => Date.now());

  const [googleError, setGoogleError] = useState<string>();

  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string>();
  const [verifying, setVerifying] = useState(false);

  const remaining = sentAt
    ? Math.max(0, RESEND_SECONDS - Math.floor((now - sentAt) / 1000))
    : 0;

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
        emailRedirectTo: `${
          location.origin
        }/auth/callback?next=${encodeURIComponent(next)}`,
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
    const { data, error } = await supabase.auth.verifyOtp({
      email: sentTo,
      token,
      type: "email",
    });
    if (error || !data.user) {
      setVerifying(false);
      setCodeError(
        error?.code === "otp_expired"
          ? "驗證碼錯誤或已過期，請再確認一次，或重新寄送。"
          : "驗證失敗，請再確認一次驗證碼。"
      );
      return;
    }
    const target = (await needsWelcome(supabase, data.user))
      ? welcomeHref(next)
      : next;
    // 整頁載入，讓資料層用新的登入狀態重新初始化
    window.location.assign(target);
  };

  return (
    <Page className="flex min-h-dvh flex-col pt-14 pb-10">
      {!sentTo ? (
        <>
          <Hero icon={Sailboat} title="登入拍拍" line="免密碼，一鍵出發" />

          {urlError && !googleError && (
            <Card className="mt-6 flex items-center gap-3">
              <IconTile icon={TriangleAlert} tone="coral" size="sm" />
              <p
                role="alert"
                className="text-[13px] leading-snug text-coral-700"
              >
                {URL_ERRORS[urlError] ?? "登入沒有成功，請重新寄一次登入連結。"}
              </p>
            </Card>
          )}

          {/* App 裡 Google 會擋內嵌瀏覽器登入，所以只在網頁版顯示 */}
          {!native && (
            <div className="mt-8">
              <GoogleLoginButton next={next} onError={setGoogleError} />
              {googleError && (
                <Card className="mt-3 flex items-center gap-3">
                  <IconTile icon={TriangleAlert} tone="sun" size="sm" />
                  <p
                    role="alert"
                    className="text-[13px] leading-snug text-ink-700"
                  >
                    {googleError}
                  </p>
                </Card>
              )}
            </div>
          )}

          <div
            className="my-6 flex items-center gap-3"
            role="separator"
            aria-label="或用 Email"
          >
            <span className="h-px flex-1 bg-line" />
            <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-500">
              <Mail size={15} aria-hidden />
              或用 Email
            </span>
            <span className="h-px flex-1 bg-line" />
          </div>

          <form onSubmit={submitEmail} noValidate className="space-y-4">
            <div>
              <IconInput
                icon={Mail}
                surface="page"
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                aria-label="Email"
                placeholder="name@example.com"
                invalid={Boolean(emailError)}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (emailError) setEmailError(undefined);
                }}
              />
              <ErrorText>{emailError}</ErrorText>
            </div>
            <BigButton
              type="submit"
              icon={Send}
              className="w-full"
              disabled={sending || remaining > 0}
            >
              {sending
                ? "寄送中…"
                : remaining > 0
                ? `${remaining} 秒後可再寄`
                : "寄送登入連結"}
            </BigButton>
          </form>

          <p className="mt-auto flex items-center justify-center gap-1.5 pt-10 text-[13px] text-ink-500">
            <UserPlus size={16} aria-hidden />
            第一次使用會自動建立帳號
          </p>
        </>
      ) : (
        <>
          <Hero
            icon={MailCheck}
            tone="leaf"
            title="查看信箱"
            line={<span className="break-all">{sentTo}</span>}
          />

          <form onSubmit={submitCode} noValidate className="mt-8">
            <p className="mb-3 flex items-center justify-center gap-1.5 text-[13px] font-medium text-ink-500">
              <KeyRound size={16} aria-hidden />
              點信中連結，或輸入 6 位數驗證碼
            </p>
            <CodeBoxes
              id="otp"
              label="6 位數驗證碼"
              value={code}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              invalid={Boolean(codeError)}
              onChange={(raw) => {
                setCode(raw.replace(/\D/g, "").slice(0, 6));
                if (codeError) setCodeError(undefined);
              }}
            />
            <ErrorText className="text-center">{codeError}</ErrorText>
            <BigButton
              type="submit"
              icon={LogIn}
              className="mt-5 w-full"
              disabled={verifying}
            >
              {verifying ? "驗證中…" : "驗證並登入"}
            </BigButton>
          </form>

          <ErrorText className="text-center">{emailError}</ErrorText>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <BigButton
              variant="soft"
              icon={RotateCw}
              disabled={sending || remaining > 0}
              onClick={() => void send(sentTo)}
            >
              {remaining > 0 ? `${remaining} 秒` : sending ? "寄送中…" : "重寄"}
            </BigButton>
            <BigButton
              variant="soft"
              icon={PenLine}
              onClick={() => {
                setSentTo(undefined);
                setEmailError(undefined);
              }}
            >
              換 Email
            </BigButton>
          </div>

          <p className="mt-auto pt-10 text-center text-[12px] text-ink-500">
            沒收到？看看垃圾郵件匣
          </p>
        </>
      )}
    </Page>
  );
}
