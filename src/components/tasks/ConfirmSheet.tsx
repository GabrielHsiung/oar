"use client";

import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";

/** 需要確認的操作（取消計時、刪除紀錄、刪除項目） */
export function ConfirmSheet({
  open,
  title,
  body,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  body?: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {body && <p className="mb-5 text-[15px] leading-relaxed text-ink-700">{body}</p>}
      <div className="flex gap-2">
        <Button variant="secondary" block onClick={onClose}>
          先不要
        </Button>
        <Button
          variant="danger"
          block
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Sheet>
  );
}
