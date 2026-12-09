"use client";

import { ChevronLeft, LogIn, Sparkles, Ticket } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CodeBoxes } from "@/components/entry/CodeBoxes";
import { BigButton, ErrorText, Hero } from "@/components/entry/ui";
import { isRoomLimitError, RoomLimitSheet } from "@/components/plus/RoomLimitSheet";
import { usePlan } from "@/components/plus/usePlan";
import { CircleButton } from "@/components/ui/App";
import { Page, PrototypeBadge } from "@/components/ui/Layout";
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
  const { rooms } = usePlan();
  // 同時進行的旅程已滿：一進來就說明（送出成功、正在離開時不跳）
  const [limitHit, setLimitHit] = useState(false);
  const blocked = (!rooms.ok && !submitting) || limitHit;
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
      if (!res.ok && isRoomLimitError(res.error)) {
        setLimitHit(true);
        return;
      }
      setError(res.ok ? "找不到這個房間。" : res.error);
      return;
    }
    toast(res.roomName ? `歡迎加入「${res.roomName}」！` : "已加入房間", "success");
    router.push(`/r/${res.roomId}`);
  };

  return (
    <Page className="flex min-h-dvh flex-col pb-10">
      <header className="flex items-center justify-between pt-4">
        <CircleButton icon={ChevronLeft} label="返回" href="/rooms" />
        <PrototypeBadge />
      </header>

      <Hero icon={Ticket} tone="sun" title="加入房間" line="輸入 6 碼邀請碼" className="pt-4" />

      <form onSubmit={submit} noValidate className="mt-8">
        <CodeBoxes
          id="invite-code"
          label="邀請碼"
          value={code}
          onChange={change}
          autoCapitalize="characters"
          invalid={Boolean(error)}
        />
        <ErrorText className="text-center">{error}</ErrorText>
        <BigButton type="submit" icon={LogIn} className="mt-5 w-full" disabled={code.length === 0 || busy}>
          {busy ? "加入中…" : "加入"}
        </BigButton>
      </form>

      {mode === "demo" && (
        <div className="mt-8">
          <p className="mb-2.5 flex items-center justify-center gap-1.5 text-[13px] text-ink-500">
            <Sparkles size={16} className="text-sun-700" aria-hidden />
            示範碼
          </p>
          <div className="flex justify-center gap-2">
            {DEMO_CODES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => change(c)}
                className="tabular inline-flex h-12 items-center gap-1.5 rounded-full bg-white px-5 font-mono text-[15px] font-bold tracking-wider text-sea-700 shadow-[var(--shadow-card)] transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-sea-500"
              >
                <Ticket size={16} className="text-sun-700" aria-hidden />
                {c}
              </button>
            ))}
          </div>
        </div>
      )}
      <RoomLimitSheet open={blocked} onClose={() => router.push("/rooms")} />
    </Page>
  );
}
