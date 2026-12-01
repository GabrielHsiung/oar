"use client";

import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { usePrototype } from "@/lib/store/prototype-store";

/** 右上角的小按鈕：用 Sheet 確認後，把示範資料還原成初始狀態 */
export function ResetDemoButton() {
  const { actions } = usePrototype();
  const toast = useToast();
  const [open, setOpen] = useState(false);

  const reset = () => {
    actions.resetPrototype();
    setOpen(false);
    toast("示範資料已重設", "success");
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-9 items-center gap-1 rounded-full px-2.5 text-[13px] text-ink-500 hover:bg-sand-100 focus-visible:outline-2 focus-visible:outline-sea-500"
      >
        <RotateCcw size={18} aria-hidden />
        重設示範資料
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="重設示範資料？">
        <p className="text-[15px] leading-relaxed text-ink-700">
          你建立的房間、紀錄、日誌都會清除，回到一開始的示範內容。這只影響這個瀏覽器。
        </p>
        <div className="mt-6 flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setOpen(false)}>
            取消
          </Button>
          <Button variant="danger" className="flex-1" onClick={reset}>
            確定重設
          </Button>
        </div>
      </Sheet>
    </>
  );
}
