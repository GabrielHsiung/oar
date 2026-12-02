"use client";

import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { ListRow } from "@/components/ui/App";
import { useToast } from "@/components/ui/Toast";
import { usePrototype } from "@/lib/store/prototype-store";
import { BigButton } from "./ui";

/** 選單列：重設示範資料（點一下先確認，再按「確定重設」） */
export function ResetDemoButton({ onDone }: { onDone?: () => void }) {
  const { actions } = usePrototype();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);

  const reset = () => {
    actions.resetPrototype();
    setConfirming(false);
    onDone?.();
    toast("示範資料已重設", "success");
  };

  if (!confirming)
    return <ListRow icon={RotateCcw} tone="sun" title="重設示範資料" subtitle="回到一開始的示範內容" chevron onClick={() => setConfirming(true)} className="min-h-14" />;

  return (
    <div className="py-2">
      <p className="text-[15px] leading-relaxed text-ink-700">房間、紀錄、日誌都會清除（只影響這個瀏覽器）。</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <BigButton variant="soft" onClick={() => setConfirming(false)}>
          取消
        </BigButton>
        <BigButton variant="danger" icon={RotateCcw} onClick={reset}>
          重設
        </BigButton>
      </div>
    </div>
  );
}
