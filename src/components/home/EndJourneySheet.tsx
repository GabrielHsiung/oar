"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Room } from "@/lib/types";

/** 管理員結束旅程的二次確認（C-3、PRD §5.2） */
export function EndJourneySheet({ room, open, onClose }: { room: Room; open: boolean; onClose: () => void }) {
  const { actions } = usePrototype();
  const toast = useToast();
  const router = useRouter();

  const confirm = () => {
    const r = actions.endJourney(room.id);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    onClose();
    toast("旅程結束了，一起來看看走過的路", "success");
    router.push(`/r/${room.id}/summary`);
  };

  return (
    <Sheet open={open} onClose={onClose} title="要結束這段旅程嗎？">
      <p className="text-[15px] leading-relaxed text-ink-700">
        結束後，「{room.name}」會停止記錄新的進度，所有夥伴進行中的計時也會一起停止。大家會看到這段旅程的成果回顧。
      </p>
      <p className="mt-2 text-[13px] text-ink-500">這個動作在示範版無法復原。</p>
      <div className="mt-5 flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={onClose}>
          再想想
        </Button>
        <Button variant="danger" className="flex-1" onClick={confirm}>
          確定結束旅程
        </Button>
      </div>
    </Sheet>
  );
}
