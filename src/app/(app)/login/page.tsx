"use client";

import { MailCheck, Sailboat } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Page, Panel, PrototypeBadge } from "@/components/ui/Layout";
import { getProfile } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * B-2 登入／註冊（示範）。
 * Phase 2 會改成 Supabase Email magic link：送出後寄信，點信中連結回到 /rooms。
 */
export default function LoginPage() {
  const { state } = usePrototype();
  const me = getProfile(state, state.currentUserId);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) {
      setError("請輸入有效的 Email，例如 name@example.com。");
      return;
    }
    setError(undefined);
    setSent(true);
  };

  return (
    <Page className="flex min-h-dvh flex-col pt-12 pb-10">
      <div className="flex items-center gap-2 text-sea-600">
        <Sailboat size={22} aria-hidden />
        <span className="font-semibold text-ink-900">同航 OAR</span>
        <PrototypeBadge />
      </div>

      <h1 className="mt-8 text-xl font-semibold">登入或註冊</h1>
      <p className="mt-1 text-[15px] leading-relaxed text-ink-700">輸入 Email，我們會寄一封登入連結給你，不需要記密碼。</p>

      {!sent ? (
        <form onSubmit={submit} noValidate className="mt-6 space-y-4">
          <Field label="Email" htmlFor="email" error={error}>
            <Input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError(undefined);
              }}
            />
          </Field>
          <Button type="submit" block size="lg">
            寄送登入連結
          </Button>
        </form>
      ) : (
        <div className="mt-6 space-y-4">
          <Panel tone="sea" className="flex items-start gap-3">
            <MailCheck size={20} className="mt-0.5 shrink-0 text-sea-600" aria-hidden />
            <div className="text-[15px] leading-relaxed">
              <p className="font-medium">示範版直接進入</p>
              <p className="text-ink-700">
                正式版會寄登入連結到 <span className="break-all">{email.trim()}</span>。現在是示範版，不會寄信，直接用示範帳號進入即可。
              </p>
            </div>
          </Panel>
          <Button href="/rooms" block size="lg">
            以示範帳號進入{me ? `（${me.displayName}）` : ""}
          </Button>
          <Button variant="ghost" block onClick={() => setSent(false)}>
            換一個 Email
          </Button>
        </div>
      )}

      <p className="mt-auto pt-10 text-center text-[13px] leading-relaxed text-ink-500">
        Phase 1 示範版：資料只存在你的瀏覽器，不會同步給其他人。
      </p>
    </Page>
  );
}
