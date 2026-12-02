"use client";

import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Photo } from "@/components/ui/Photo";
import { Sheet } from "@/components/ui/Sheet";
import type { ChatMessage } from "@/lib/types";

/** 收回自己的訊息（確認） */
export function RecallSheet({
  message,
  onClose,
  onConfirm,
}: {
  message: ChatMessage | null;
  onClose: () => void;
  onConfirm: (m: ChatMessage) => void;
}) {
  return (
    <Sheet open={message !== null} onClose={onClose} title="收回訊息？">
      {message && (
        <>
          <div className="flex items-center gap-3 rounded-3xl bg-white p-3 shadow-[var(--shadow-card)]">
            {message.photo && <Photo refValue={message.photo} zoomable={false} className="h-14 w-14 shrink-0" />}
            <p className="line-clamp-3 min-w-0 flex-1 text-[14px] break-words whitespace-pre-wrap text-ink-700">
              {message.content || "照片"}
            </p>
          </div>
          <p className="mt-2 px-1 text-[12px] text-ink-500">收回後，大家都看不到這則訊息。</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button variant="secondary" size="lg" onClick={onClose} className="h-12 rounded-2xl">
              取消
            </Button>
            <Button variant="danger" size="lg" onClick={() => onConfirm(message)} className="h-12 rounded-2xl">
              <Undo2 size={18} aria-hidden />
              收回
            </Button>
          </div>
        </>
      )}
    </Sheet>
  );
}
