"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Page, PageHeader, PrototypeBadge } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";
import { usePrototype } from "@/lib/store/prototype-store";

const CODE_LENGTH = 6;
const DEMO_CODES = ["SAIL28", "EXAM90"];

/** B-5 用邀請碼加入房間 */
export default function JoinPage() {
  const { actions, mode } = usePrototype();
  const toast = useToast();
  const router = useRouter();
  // 支援邀請連結 /join?code=XXXXXX 自動帶入（本頁在 PrototypeProvider 掛載後才渲染，window 一定存在）
  const [code, setCode] = useState(() =>
    typeof window === "undefined"
      ? ""
      : (new URLSearchParams(window.location.search).get("code") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LENGTH),
  );
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  // 示範模式是瞬間完成，不顯示「加入中」以維持原本的樣子
  const busy = submitting && mode === "live";

  const change = (v: string) => {
    setCode(v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LENGTH));
    if (error) setError(undefined);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (code.length !== CODE_LENGTH) {
      setError(`邀請碼是 ${CODE_LENGTH} 個英文或數字。`);
      return;
    }
    // 正式模式要問伺服器，所以是非同步
    setSubmitting(true);
    const res = await actions.joinRoom(code);
    if (!res.ok || !res.roomId) {
      setSubmitting(false);
      setError(res.ok ? "找不到這個房間。" : res.error);
      return;
    }
    toast(res.roomName ? `歡迎上船！已加入「${res.roomName}」` : "已加入房間", "success");
    router.push(`/r/${res.roomId}`);
  };

  return (
    <Page className="pb-12">
      <PageHeader title="加入房間" backHref="/rooms" right={<PrototypeBadge />} />
      <p className="text-[15px] leading-relaxed text-ink-700">輸入朋友給你的 6 碼邀請碼，就能一起出發。</p>

      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
        <Field label="邀請碼" htmlFor="invite-code" error={error}>
          <Input
            id="invite-code"
            value={code}
            onChange={(e) => change(e.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={CODE_LENGTH}
            placeholder="ABC123"
            className="tabular h-14 text-center font-mono text-2xl tracking-[0.3em] placeholder:tracking-[0.3em]"
          />
        </Field>
        <Button type="submit" block size="lg" disabled={code.length === 0 || busy}>
          {busy ? "加入中…" : "加入房間"}
        </Button>
      </form>

      {mode === "demo" && (
        <div className="mt-8 text-[13px] leading-relaxed text-ink-500">
          <p>示範版可以試試這些邀請碼（已是成員會直接進入）：</p>
          <div className="mt-2 flex gap-2">
            {DEMO_CODES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => change(c)}
                className="h-9 rounded-full bg-sand-100 px-3 font-mono text-sm text-ink-700 hover:bg-sand-200 focus-visible:outline-2 focus-visible:outline-sea-500"
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      )}
    </Page>
  );
}
