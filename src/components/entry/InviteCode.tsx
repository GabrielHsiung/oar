"use client";

import { Copy, PartyPopper, Sailboat, Ticket } from "lucide-react";
import { Card } from "@/components/ui/App";
import { useToast } from "@/components/ui/Toast";
import { BigButton, Hero } from "./ui";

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
    <div className="flex flex-col items-center pt-14 text-center">
      <Hero icon={PartyPopper} tone="leaf" title="房間建好了" line={`「${roomName}」準備出發`} />

      <Card className="mt-8 w-full">
        <p className="mb-3 flex items-center justify-center gap-1.5 text-[13px] font-medium text-ink-500">
          <Ticket size={16} className="text-sun-700" aria-hidden />
          邀請碼
        </p>
        {pending ? (
          <p className="flex h-16 items-center justify-center text-[15px] text-ink-500" aria-live="polite" aria-busy="true">
            產生中…
          </p>
        ) : (
          <div className="grid grid-cols-6 gap-2" role="img" aria-label={`邀請碼 ${code.split("").join(" ")}`}>
            {code.split("").map((ch, i) => (
              <span
                key={i}
                className="tabular flex aspect-[4/5] max-h-16 items-center justify-center rounded-2xl bg-sea-50 font-mono text-2xl font-bold text-sea-700"
                aria-hidden
              >
                {ch}
              </span>
            ))}
          </div>
        )}
        <BigButton variant="soft" icon={Copy} className="mt-4 w-full" onClick={copy} disabled={pending}>
          複製邀請碼
        </BigButton>
      </Card>

      <div className="mt-3 w-full">
        <BigButton href={`/r/${roomId}`} icon={Sailboat} className="w-full">
          進入房間
        </BigButton>
      </div>
      <p className="mt-3 text-[12px] text-ink-500">房間裡也找得到邀請碼</p>
    </div>
  );
}
