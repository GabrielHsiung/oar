"use client";

import { Copy, MessageSquareText, Ticket } from "lucide-react";
import { ActionTile, IconTile } from "@/components/ui/App";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import type { Room } from "@/lib/types";

function inviteMessage(room: Room): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return [
    `我在「同航 OAR」開了一段旅程「${room.name}」，想邀請你一起出發！`,
    `我們的共同目標：${room.mission}`,
    `點這裡加入：${origin}/join?code=${room.inviteCode}（邀請碼 ${room.inviteCode}）`,
  ].join("\n");
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** 邀請朋友（C-4）：邀請碼大字＋兩顆複製方塊 */
export function InviteSheet({ room, open, onClose }: { room: Room; open: boolean; onClose: () => void }) {
  const toast = useToast();

  const copyCode = async () => {
    if (await copy(room.inviteCode)) toast("已複製邀請碼", "success");
    else toast("沒辦法自動複製，請手動選取邀請碼", "error");
  };
  const copyMessage = async () => {
    if (await copy(inviteMessage(room))) toast("已複製邀請文字，貼給朋友吧", "success");
    else toast("沒辦法自動複製，請手動傳送邀請碼", "error");
  };

  return (
    <Sheet open={open} onClose={onClose} title="邀請夥伴">
      <div className="flex flex-col items-center rounded-3xl bg-white px-4 py-6 text-center shadow-[var(--shadow-card)]">
        <IconTile icon={Ticket} tone="sea" size="lg" />
        <p className="tabular mt-3 text-4xl font-bold tracking-[0.2em] text-sea-700 select-all">{room.inviteCode}</p>
        <p className="mt-1 text-[13px] text-ink-500">邀請碼</p>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <ActionTile icon={Copy} label="複製邀請碼" onClick={copyCode} />
        <ActionTile icon={MessageSquareText} tone="leaf" label="複製邀請文字" sublabel="含目標與連結" onClick={copyMessage} />
      </div>
    </Sheet>
  );
}
