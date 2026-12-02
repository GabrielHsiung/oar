"use client";

import { useEffect, useRef } from "react";
import { useToast } from "@/components/ui/Toast";
import { myNotifications } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { NotificationKind } from "@/lib/types";
import { isSystemNotification, NOTIFY_TOPIC, senderName } from "./kinds";

const TOAST_KINDS: NotificationKind[] = ["nudge", "started", "done"];

/**
 * 正在看這個房間時，新到的通知（敲一下／夥伴開始／夥伴完成／每日提醒／加入申請等系統通知）用 toast 提示一下。
 * 比對上一次的未讀 id 集合；第一次掛載只記錄、不提示。不畫任何東西。
 */
export function NotifyToaster({ roomId }: { roomId: string }) {
  const { state } = usePrototype();
  const toast = useToast();
  const seen = useRef<Set<string> | null>(null);

  const unread = myNotifications(state, roomId).filter((n) => !n.readAt && TOAST_KINDS.includes(n.kind));
  const key = unread.map((n) => n.id).join(",");

  useEffect(() => {
    const ids = new Set(unread.map((n) => n.id));
    if (seen.current) {
      const fresh = unread.filter((n) => !seen.current!.has(n.id)).slice(0, 2);
      for (const n of fresh) {
        if (n.topic) toast(`${NOTIFY_TOPIC[n.topic].title}：${n.body}`, n.topic === "join_approved" ? "success" : "info");
        else if (isSystemNotification(n)) toast(`每日提醒：${n.body}`, "info");
        else if (n.kind === "nudge") toast(`${senderName(state, n)} 敲了你：${n.body}`, "info");
        else toast(n.body, n.kind === "done" ? "success" : "info");
      }
    }
    seen.current = ids;
    // 只在未讀集合改變時比對
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return null;
}
