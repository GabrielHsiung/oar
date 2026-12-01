"use client";

import { Copy, MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/Button";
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

/** 邀請朋友（C-4）：邀請碼大字＋複製 */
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
    <Sheet open={open} onClose={onClose} title="邀請朋友一起出發">
      <p className="text-[15px] leading-relaxed text-ink-700">
        把邀請碼傳給朋友，他在「加入房間」輸入後，就會和你們在同一艘船上。
      </p>
      <div className="mt-5 rounded-[var(--radius-card)] bg-sea-50 px-4 py-6 text-center">
        <p className="text-[13px] text-ink-500">邀請碼</p>
        <p className="tabular mt-1 text-4xl font-semibold tracking-[0.2em] text-sea-700 select-all">{room.inviteCode}</p>
      </div>
      <div className="mt-4 space-y-2">
        <Button block onClick={copyCode}>
          <Copy size={18} />
          複製邀請碼
        </Button>
        <Button block variant="secondary" onClick={copyMessage}>
          <MessageSquareText size={18} />
          複製邀請文字
        </Button>
      </div>
      <p className="mt-3 text-center text-[13px] text-ink-500">邀請文字會附上房間名稱、共同目標與加入方式</p>
    </Sheet>
  );
}
