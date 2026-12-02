"use client";

import { Bell, CheckCheck, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EmptyArt } from "@/components/art";
import { Card, CircleButton, IconTile } from "@/components/ui/App";
import { Sheet } from "@/components/ui/Sheet";
import { cn } from "@/lib/cn";
import { formatRelative } from "@/lib/dates";
import { useNow } from "@/lib/hooks/useNow";
import { myNotifications, unreadCount } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import { notifyMeta } from "./kinds";

/** 通知列表（這個房間） */
function NotificationList({ roomId, onNavigate }: { roomId: string; onNavigate: () => void }) {
  const { state, actions } = usePrototype();
  const now = useNow(30_000);
  const list = myNotifications(state, roomId).slice(0, 50);

  if (list.length === 0) {
    return (
      <div className="flex flex-col items-center py-6 text-center">
        <EmptyArt kind="notifications" className="h-36" />
        <p className="mt-4 text-[15px] font-semibold text-ink-900">還沒有通知</p>
        <p className="mt-1 text-[13px] text-ink-500">夥伴敲你、開始或完成，或有人申請加入時，會出現在這裡</p>
      </div>
    );
  }

  return (
    <Card className="py-1.5">
      <ul className="divide-y divide-line">
        {list.map((n) => {
          const { Icon, tone, title, detail, href } = notifyMeta(state, n);
          const unread = !n.readAt;
          const cls = "flex min-h-14 w-full items-center gap-3 py-2.5 text-left active:opacity-70";
          const inner = (
            <>
              <IconTile icon={Icon} tone={tone} size="md" />
              <span className="min-w-0 flex-1">
                <span className={cn("block truncate text-[15px] text-ink-900", unread ? "font-bold" : "font-medium")}>{title}</span>
                {detail && <span className="line-clamp-2 text-[13px] leading-snug text-ink-700">{detail}</span>}
                <span className="block truncate text-[12px] text-ink-500">{formatRelative(n.createdAt, now)}</span>
              </span>
              {unread && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-coral-400" aria-hidden />}
              {href && <ChevronRight size={18} className="shrink-0 text-ink-300" aria-hidden />}
            </>
          );
          return (
            <li key={n.id}>
              {href ? (
                <Link
                  href={href}
                  onClick={() => {
                    if (unread) actions.markNotificationsRead([n.id]);
                    onNavigate();
                  }}
                  className={cls}
                  aria-label={unread ? `${title}（未讀）` : title}
                >
                  {inner}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => unread && actions.markNotificationsRead([n.id])}
                  className={cls}
                  aria-label={unread ? `${title}（未讀，點一下標為已讀）` : title}
                >
                  {inner}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/** AppBar／橫幅上的通知鈴鐺：未讀數紅點，點開通知面板 */
export function NotificationBell({ roomId, className }: { roomId: string; className?: string }) {
  const { state, actions } = usePrototype();
  const [open, setOpen] = useState(false);
  const unread = unreadCount(state, roomId);
  const unreadIds = myNotifications(state, roomId)
    .filter((n) => !n.readAt)
    .map((n) => n.id);

  return (
    <>
      <span className={cn("relative inline-flex", className)}>
        <CircleButton icon={Bell} label={unread ? `通知，${unread} 則未讀` : "通知"} onClick={() => setOpen(true)} />
        {unread > 0 && (
          <span
            className="tabular pointer-events-none absolute -top-1 -right-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-coral-400 px-1 text-[11px] font-bold text-white ring-2 ring-white"
            aria-hidden
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </span>
      <Sheet open={open} onClose={() => setOpen(false)} title="通知">
        {unread > 0 && (
          <button
            type="button"
            onClick={() => actions.markNotificationsRead(unreadIds)}
            className="mb-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white text-[15px] font-semibold text-sea-600 shadow-[var(--shadow-card)] transition-transform active:scale-[0.98]"
          >
            <CheckCheck size={20} aria-hidden />
            全部已讀
          </button>
        )}
        <NotificationList roomId={roomId} onNavigate={() => setOpen(false)} />
      </Sheet>
    </>
  );
}
