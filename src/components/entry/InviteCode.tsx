"use client";

import { Copy, PartyPopper } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";

/** 伺服器還沒回傳邀請碼時的佔位（見 src/lib/store/live-sync.ts） */
const PENDING_CODE = "------";

/** 建立成功後：大字邀請碼＋複製＋進入房間 */
export function InviteResult({ roomName, code, roomId }: { roomName: string; code: string; roomId: string }) {
  const toast = useToast();
  // 正式模式：邀請碼由伺服器產生，本地先放 "------"，重新讀取後會換成真的碼
  const pending = code === PENDING_CODE;

  const copy = async () => {
    try {
      if (!navigator.clipboard) throw new Error("no clipboard");
      await navigator.clipboard.writeText(code);
      toast("已複製邀請碼", "success");
    } catch {
      toast("無法自動複製，請手動記下邀請碼", "error");
    }
  };

  return (
    <div className="flex flex-col items-center pt-10 pb-8 text-center">
      <PartyPopper size={22} className="mb-3 text-leaf-500" aria-hidden />
      <h2 className="text-xl font-semibold">房間建立好了</h2>
      <p className="mt-1 text-[15px] text-ink-700">「{roomName}」準備出發</p>

      <Panel tone="sand" className="mt-8 w-full">
        <p className="text-[13px] text-ink-500">把邀請碼傳給夥伴，他們在「加入房間」輸入就能上船</p>
        {pending ? (
          <p className="mt-3 flex h-10 items-center justify-center text-[15px] text-ink-500" aria-live="polite" aria-busy="true">
            產生中…
          </p>
        ) : (
          <p className="tabular mt-3 font-mono text-4xl font-semibold tracking-[0.3em] text-sea-700" aria-label={`邀請碼 ${code.split("").join(" ")}`}>
            {code}
          </p>
        )}
        <Button variant="secondary" size="sm" className="mt-4" onClick={copy} disabled={pending}>
          <Copy size={18} aria-hidden />
          複製邀請碼
        </Button>
      </Panel>

      <Button href={`/r/${roomId}`} size="lg" block className="mt-8">
        進入房間
      </Button>
      <p className="mt-3 text-[13px] text-ink-500">之後也可以在房間裡找到邀請碼。</p>
    </div>
  );
}
