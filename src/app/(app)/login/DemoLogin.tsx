"use client";

import { ArrowRight, Mail, MailCheck, PenLine, Sailboat } from "lucide-react";
import { useState } from "react";
import { EMAIL_RE } from "@/components/auth/email";
import { BigButton, ErrorText, Hero, IconInput } from "@/components/entry/ui";
import { Card, IconTile } from "@/components/ui/App";
import { Page, PrototypeBadge } from "@/components/ui/Layout";
import { getProfile } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";

/** B-2 登入／註冊（示範模式）：不寄信，直接用示範帳號進入。 */
export function DemoLogin() {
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
    <Page className="flex min-h-dvh flex-col pt-14 pb-10">
      <Hero icon={Sailboat} title="登入同航" line="輸入 Email，免密碼" />
      <div className="mt-3 flex justify-center">
        <PrototypeBadge />
      </div>

      {!sent ? (
        <form onSubmit={submit} noValidate className="mt-8 space-y-4">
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
              invalid={Boolean(error)}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError(undefined);
              }}
            />
            <ErrorText>{error}</ErrorText>
          </div>
          <BigButton type="submit" trailingIcon={ArrowRight} className="w-full">
            繼續
          </BigButton>
        </form>
      ) : (
        <div className="mt-8 space-y-3">
          <Card className="flex items-center gap-3">
            <IconTile icon={MailCheck} tone="sea" />
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-ink-900">示範版直接進入</p>
              <p className="truncate text-[13px] text-ink-500">{email.trim()}・不會寄信</p>
            </div>
          </Card>
          <BigButton href="/rooms" trailingIcon={ArrowRight} className="w-full">
            進入{me ? `（${me.displayName}）` : ""}
          </BigButton>
          <BigButton variant="soft" icon={PenLine} className="w-full" onClick={() => setSent(false)}>
            換一個 Email
          </BigButton>
        </div>
      )}
    </Page>
  );
}
