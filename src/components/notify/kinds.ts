import {
  AlarmClock,
  CircleCheck,
  ClipboardList,
  Hand,
  MessageCircle,
  PartyPopper,
  Play,
  UserPlus,
  UserX,
  type LucideIcon,
} from "lucide-react";
import type { Tone } from "@/components/ui/App";
import type { AppNotification, NotificationKind, NotificationTopic, PrototypeState } from "@/lib/types";

/** 通知類型的圖示與色調 */
export const NOTIFY_KIND: Record<NotificationKind, { Icon: LucideIcon; tone: Tone; label: string }> = {
  nudge: { Icon: Hand, tone: "sun", label: "敲一下" },
  started: { Icon: Play, tone: "sea", label: "開始" },
  done: { Icon: CircleCheck, tone: "leaf", label: "完成" },
  chat: { Icon: MessageCircle, tone: "coral", label: "聊天" },
};

/** 系統通知主題的圖示、標題與連結 */
export const NOTIFY_TOPIC: Record<NotificationTopic, { Icon: LucideIcon; tone: Tone; title: string; href: (roomId: string) => string }> = {
  join_request: { Icon: UserPlus, tone: "sun", title: "有人申請加入", href: (r) => `/r/${r}/settings#requests` },
  join_approved: { Icon: PartyPopper, tone: "leaf", title: "加入申請通過了", href: (r) => `/r/${r}` },
  join_rejected: { Icon: UserX, tone: "sand", title: "加入申請沒有通過", href: () => "/explore" },
  quiz: { Icon: ClipboardList, tone: "sea", title: "房主出了回顧題", href: (r) => `/r/${r}/review` },
};

/** 沒有發送者、也沒有主題的敲一下＝系統的每日提醒 */
const REMINDER = { Icon: AlarmClock, tone: "sea" as Tone, title: "每日提醒" };

export function isSystemNotification(n: AppNotification): boolean {
  return Boolean(n.topic) || (n.kind === "nudge" && !n.senderId);
}

export function senderName(s: PrototypeState, n: AppNotification): string {
  if (!n.senderId) return "夥伴";
  return s.profiles.find((p) => p.id === n.senderId)?.displayName ?? "夥伴";
}

/** 通知的主標題：敲一下的 body 不含名字，其他類型的 body 已經含名字；系統通知用固定標題 */
export function notifyTitle(s: PrototypeState, n: AppNotification): string {
  if (n.topic) return NOTIFY_TOPIC[n.topic].title;
  if (n.kind === "nudge" && !n.senderId) return REMINDER.title;
  return n.kind === "nudge" ? `${senderName(s, n)} 敲了你一下` : n.body;
}

/** 列表顯示用：圖示、色調、標題、副標（內文）、點了要去哪 */
export function notifyMeta(
  s: PrototypeState,
  n: AppNotification,
): { Icon: LucideIcon; tone: Tone; title: string; detail: string | null; href: string | null } {
  if (n.topic) {
    const t = NOTIFY_TOPIC[n.topic];
    return { Icon: t.Icon, tone: t.tone, title: t.title, detail: n.body || null, href: t.href(n.roomId) };
  }
  if (n.kind === "nudge" && !n.senderId) {
    return { Icon: REMINDER.Icon, tone: REMINDER.tone, title: REMINDER.title, detail: n.body || null, href: `/r/${n.roomId}/tasks` };
  }
  const k = NOTIFY_KIND[n.kind];
  return { Icon: k.Icon, tone: k.tone, title: notifyTitle(s, n), detail: n.kind === "nudge" ? `「${n.body}」` : null, href: null };
}
