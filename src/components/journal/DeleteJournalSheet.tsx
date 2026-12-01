"use client";

import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { usePrototype } from "@/lib/store/prototype-store";
import type { JournalEntry } from "@/lib/types";

/** 刪除自己的日誌前再確認一次 */
export function DeleteJournalSheet({ entry, onClose }: { entry: JournalEntry | null; onClose: () => void }) {
  const { actions } = usePrototype();
  const toast = useToast();

  const confirm = () => {
    if (!entry) return;
    const res = actions.deleteJournal(entry.id);
    if (!res.ok) {
      toast(res.error, "error");
      return;
    }
    toast("已刪除這則紀錄", "success");
    onClose();
  };

  return (
    <Sheet open={!!entry} onClose={onClose} title="刪除這則紀錄？">
      {entry && (
        <div className="space-y-4">
          <p className="line-clamp-3 text-[15px] leading-relaxed whitespace-pre-wrap text-ink-700">{entry.content}</p>
          <p className="text-[13px] text-ink-500">刪除後就找不回來了。</p>
          <div className="flex gap-2">
            <Button variant="secondary" block onClick={onClose}>
              取消
            </Button>
            <Button variant="danger" block onClick={confirm}>
              刪除
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
