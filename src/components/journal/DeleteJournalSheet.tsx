"use client";

import { Trash2, X } from "lucide-react";
import { IconTile } from "@/components/ui/App";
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
          <div className="flex items-start gap-3 rounded-3xl bg-white p-4 shadow-[var(--shadow-card)]">
            <IconTile icon={Trash2} tone="coral" />
            <p className="line-clamp-3 min-w-0 flex-1 text-[15px] leading-relaxed whitespace-pre-wrap text-ink-700">{entry.content}</p>
          </div>
          <p className="text-center text-[12px] text-ink-500">刪除後就找不回來了</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" size="lg" onClick={onClose} className="h-13 rounded-2xl">
              <X size={20} />
              取消
            </Button>
            <Button variant="danger" size="lg" onClick={confirm} className="h-13 rounded-2xl">
              <Trash2 size={20} />
              刪除
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
