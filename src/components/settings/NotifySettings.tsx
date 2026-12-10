"use client";

import { CircleCheckBig, Hand, MessageCircle, Play } from "lucide-react";
import { Card, ListRow, Pill } from "@/components/ui/App";
import { useToast } from "@/components/ui/Toast";
import { usePrototype } from "@/lib/store/prototype-store";
import type { NotifyPrefs } from "@/lib/types";
import { ToggleRow } from "./ToggleRow";

const ROWS: { key: keyof NotifyPrefs; icon: typeof Play; tone: "sea" | "leaf" | "coral"; title: string; subtitle: string }[] = [
  { key: "started", icon: Play, tone: "sea", title: "夥伴開始", subtitle: "有人開始做任務時" },
  { key: "done", icon: CircleCheckBig, tone: "leaf", title: "夥伴完成", subtitle: "有人完成今天的目標時" },
  { key: "chat", icon: MessageCircle, tone: "coral", title: "聊天訊息", subtitle: "聊天室有新訊息時" },
];

const DEFAULTS: NotifyPrefs = { started: true, done: true, chat: true };

/** 我在這個房間要收哪些通知 */
export function NotifySettings({ roomId }: { roomId: string }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const me = state.members.find((m) => m.roomId === roomId && m.userId === state.currentUserId);
  const prefs = { ...DEFAULTS, ...me?.notifyPrefs };
  // 被敲的設定是跟著人走（所有房間共用），在「我」頁調整；這裡只顯示目前的狀態
  const gap = state.profiles.find((p) => p.id === state.currentUserId)?.nudgeGapSeconds ?? 0;
  const nudgeLabel =
    gap === -1 ? "目前不接受敲一下" : gap > 0 ? `同一個人每 ${gap >= 3600 ? `${Math.round(gap / 3600)} 小時` : `${Math.round(gap / 60)} 分鐘`}最多敲你一次` : "夥伴隨時都能敲你";

  const change = (key: keyof NotifyPrefs, on: boolean) => {
    const r = actions.setNotifyPrefs(roomId, { [key]: on });
    if (!r.ok) toast(r.error, "error");
  };

  return (
    <Card className="py-1.5">
      <div className="divide-y divide-line">
        {ROWS.map((r) => (
          <ToggleRow key={r.key} icon={r.icon} tone={r.tone} title={r.title} subtitle={r.subtitle} on={prefs[r.key] !== false} onChange={(v) => change(r.key, v)} />
        ))}
        <ListRow
          icon={Hand}
          tone="sun"
          title="敲一下"
          subtitle={nudgeLabel}
          href="/me"
          trailing={
            <Pill tone="sun" className="shrink-0">
              到「我」設定
            </Pill>
          }
          className="min-h-14"
        />
      </div>
    </Card>
  );
}
