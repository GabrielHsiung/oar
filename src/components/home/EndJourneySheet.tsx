"use client";

import { Anchor, Square, TriangleAlert, Trophy } from "lucide-react";
import { useRouter } from "next/navigation";
import { IconTile } from "@/components/ui/App";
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
    <Sheet open={open} onClose={onClose} title="結束旅程？">
      <div className="flex flex-col items-center text-center">
        <IconTile icon={Anchor} tone="coral" size="xl" />
        <p className="mt-3 text-[17px] font-bold text-ink-900">{room.name}</p>
        <ul className="mt-4 w-full space-y-2 text-left">
          {[
            { icon: Square, text: "停止記錄新進度與所有計時" },
            { icon: Trophy, text: "大家會看到成果回顧" },
            { icon: TriangleAlert, text: "示範版無法復原" },
          ].map(({ icon, text }) => (
            <li key={text} className="flex items-center gap-3 rounded-2xl bg-white px-3 py-2.5 shadow-[var(--shadow-card)]">
              <IconTile icon={icon} tone="sand" size="sm" />
              <span className="text-[14px] text-ink-700">{text}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button variant="secondary" size="lg" onClick={onClose}>
          再想想
        </Button>
        <Button variant="danger" size="lg" onClick={confirm}>
          確定結束
        </Button>
      </div>
    </Sheet>
  );
}
