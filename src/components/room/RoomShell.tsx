"use client";

import { BookHeart, ChartNoAxesColumn, ListChecks, Sailboat } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { EmptyState, Page } from "@/components/ui/Layout";
import { cn } from "@/lib/cn";
import { getRoom, isMember } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import { ActiveTimerBar } from "./ActiveTimerBar";

/** 房間內的共用外框：底部四個主要頁面（PRD §12）＋進行中計時列 */
export function RoomShell({ roomId, children }: { roomId: string; children: React.ReactNode }) {
  const { state } = usePrototype();
  const pathname = usePathname();
  const room = getRoom(state, roomId);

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
    { href: base, label: "房間", Icon: Sailboat, match: (p: string) => p === base || p.startsWith(`${base}/mission`) || p.startsWith(`${base}/summary`) },
    { href: `${base}/tasks`, label: "任務", Icon: ListChecks, match: (p: string) => p.startsWith(`${base}/tasks`) },
    { href: `${base}/journal`, label: "日誌", Icon: BookHeart, match: (p: string) => p.startsWith(`${base}/journal`) },
    { href: `${base}/progress`, label: "進度", Icon: ChartNoAxesColumn, match: (p: string) => p.startsWith(`${base}/progress`) },
  ];

  return (
    <div className="min-h-dvh pb-32">
      {children}
      <div className="fixed inset-x-0 bottom-0 z-30">
        <ActiveTimerBar roomId={roomId} />
        <nav aria-label="房間導覽" className="pb-safe border-t border-line/60 bg-white/95 backdrop-blur">
          <ul className="mx-auto flex max-w-lg px-2">
            {tabs.map(({ href, label, Icon, match }) => {
              const active = match(pathname);
              return (
                <li key={href} className="flex-1">
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] font-medium transition-colors",
                      active ? "text-sea-600" : "text-ink-500",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-8 w-14 items-center justify-center rounded-full transition-colors",
                        active ? "bg-sea-100" : "bg-transparent",
                      )}
                    >
                      <Icon size={22} strokeWidth={active ? 2.3 : 1.8} />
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
