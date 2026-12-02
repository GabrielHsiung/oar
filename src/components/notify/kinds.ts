import { CircleCheck, Hand, MessageCircle, Play, type LucideIcon } from "lucide-react";
import type { Tone } from "@/components/ui/App";
import type { AppNotification, NotificationKind, PrototypeState } from "@/lib/types";

/** 通知類型的圖示與色調 */
export const NOTIFY_KIND: Record<NotificationKind, { Icon: LucideIcon; tone: Tone; label: string }> = {
  nudge: { Icon: Hand, tone: "sun", label: "敲一下" },
  started: { Icon: Play, tone: "sea", label: "開始" },
  done: { Icon: CircleCheck, tone: "leaf", label: "完成" },
  chat: { Icon: MessageCircle, tone: "coral", label: "聊天" },
};

export function senderName(s: PrototypeState, n: AppNotification): string {
  if (!n.senderId) return "夥伴";
  return s.profiles.find((p) => p.id === n.senderId)?.displayName ?? "夥伴";
}

/** 通知的主標題：敲一下的 body 不含名字，其他類型的 body 已經含名字 */
export function notifyTitle(s: PrototypeState, n: AppNotification): string {
  return n.kind === "nudge" ? `${senderName(s, n)} 敲了你一下` : n.body;
}
