"use client";

import { BookHeart, ChartNoAxesColumn, ListChecks, MessageCircle, Sailboat } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState, Page } from "@/components/ui/Layout";
import { cn } from "@/lib/cn";
import { getRoom, isMember, unreadCount } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import { ActiveTimerBar } from "./ActiveTimerBar";

/**
 * 底部固定區的「插槽」：頁面可以用 createPortal 把東西（例如聊天輸入列）放進來，
 * 它會排在進行中計時列與底部導覽的上方，不會互相遮住。
 */
const RoomDockContext = createContext<HTMLDivElement | null>(null);
export const useRoomDock = () => useContext(RoomDockContext);

/** 房間內的共用外框：底部五個主要頁面（PRD §12）＋進行中計時列 */
export function RoomShell({ roomId, children }: { roomId: string; children: React.ReactNode }) {
  const { state } = usePrototype();
  const pathname = usePathname();
  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => setPending(null), [pathname]);
  const room = getRoom(state, roomId);
  const [dock, setDock] = useState<HTMLDivElement | null>(null);
  const [bottom, setBottom] = useState<HTMLDivElement | null>(null);
  const [bottomH, setBottomH] = useState(128);

  // 量測底部固定區（插槽＋計時列＋導覽）的高度，內容底部留同樣的空間
  useEffect(() => {
    if (!bottom) return;
    const ro = new ResizeObserver(() => setBottomH(bottom.offsetHeight));
    ro.observe(bottom);
    return () => ro.disconnect();
  }, [bottom]);

  if (!room || !isMember(state, roomId)) {
    return (
      <Page>
        <EmptyState
          icon={<Sailboat size={36} />}
          title="找不到這個房間"
          body="可能是網址錯了，或你還不是這個房間的成員。"
          action={<Button href="/rooms">回到我的房間</Button>}
        />
      </Page>
    );
  }

  const base = `/r/${roomId}`;
  const tabs = [
    { href: base, label: "房間", Icon: Sailboat, match: (p: string) => p === base || p.startsWith(`${base}/mission`) || p.startsWith(`${base}/settings`) || p.startsWith(`${base}/summary`) },
    { href: `${base}/tasks`, label: "任務", Icon: ListChecks, match: (p: string) => p.startsWith(`${base}/tasks`) },
    { href: `${base}/chat`, label: "聊天", Icon: MessageCircle, match: (p: string) => p.startsWith(`${base}/chat`) },
    { href: `${base}/journal`, label: "日誌", Icon: BookHeart, match: (p: string) => p.startsWith(`${base}/journal`) },
    { href: `${base}/progress`, label: "進度", Icon: ChartNoAxesColumn, match: (p: string) => p.startsWith(`${base}/progress`) || p.startsWith(`${base}/review`) || p.startsWith(`${base}/quiz`) },
  ];

  const chatUnread = unreadCount(state, roomId, ["chat"]);

  return (
    <div
      className="min-h-dvh"
      style={{ paddingBottom: bottomH + 16, ["--room-bottom" as string]: `${bottomH}px` } as React.CSSProperties}
    >
      <RoomDockContext.Provider value={dock}>{children}</RoomDockContext.Provider>
      <div ref={setBottom} className="fixed inset-x-0 bottom-0 z-30">
        <div ref={setDock} />
        <ActiveTimerBar roomId={roomId} />
        <nav aria-label="房間導覽" className="pb-safe border-t border-line/60 bg-white/95 backdrop-blur">
          <ul className="mx-auto grid max-w-lg grid-cols-5 px-1">
            {tabs.map(({ href, label, Icon, match }) => {
              // 點下去就先亮起來（不等頁面載完），感覺才不會卡
              const active = pending ? pending === href : match(pathname);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    prefetch
                    onClick={() => setPending(href)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-12 flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] font-medium transition-colors active:scale-95",
                      active ? "text-sea-600" : "text-ink-500",
                    )}
                  >
                    <span
                      className={cn(
                        "relative flex h-8 w-12 items-center justify-center rounded-full transition-colors",
                        active ? "bg-sea-100" : "bg-transparent",
                      )}
                    >
                      <Icon size={24} strokeWidth={active ? 2.3 : 1.8} />
                      {href === `${base}/chat` && chatUnread > 0 && (
                        <span
                          className="tabular absolute -top-1 right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-coral-400 px-1 text-[10px] leading-none font-bold text-white ring-2 ring-white"
                          aria-label={`${chatUnread} 則未讀`}
                        >
                          {chatUnread > 9 ? "9+" : chatUnread}
                        </span>
                      )}
                    </span>
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}
