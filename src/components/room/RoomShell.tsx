"use client";

import { BookHeart, ChartNoAxesColumn, ChevronLeft, ListChecks, MessageCircle, Sailboat } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { getTheme, themeStyle } from "@/components/themes/themes";
import "@/components/themes/themes.css";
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

/** 捲動超過 px 時回傳 true（只在 active 時監聽；值沒變不會重畫） */
function useScrolledPast(px: number, active: boolean) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    if (!active) return;
    const on = () => setPast(window.scrollY > px);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [px, active]);
  return active && past;
}

/** 房間內的共用外框：頂部「‹ 旅程」返回列（五個主分頁）＋底部五個主要頁面（PRD §12）＋進行中計時列 */
export function RoomShell({ roomId, children }: { roomId: string; children: React.ReactNode }) {
  const { state } = usePrototype();
  const pathname = usePathname();
  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => setPending(null), [pathname]);
  const room = getRoom(state, roomId);
  const [dock, setDock] = useState<HTMLDivElement | null>(null);
  const [bottom, setBottom] = useState<HTMLDivElement | null>(null);
  const [bottomH, setBottomH] = useState(128);
  const base = `/r/${roomId}`;
  const onHome = pathname === base;
  // 頂部「‹ 旅程」列只放在五個主分頁；子頁（設定、初衷、回顧…）有自己回上一層的返回鈕
  const tabRoot = onHome || ["tasks", "chat", "journal", "progress"].some((t) => pathname === `${base}/${t}`);
  const solid = useScrolledPast(onHome ? 170 : 4, tabRoot);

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

  const tabs = [
    { href: base, label: "房間", Icon: Sailboat, match: (p: string) => p === base || p.startsWith(`${base}/mission`) || p.startsWith(`${base}/settings`) || p.startsWith(`${base}/summary`) },
    { href: `${base}/tasks`, label: "任務", Icon: ListChecks, match: (p: string) => p.startsWith(`${base}/tasks`) },
    { href: `${base}/chat`, label: "聊天", Icon: MessageCircle, match: (p: string) => p.startsWith(`${base}/chat`) },
    { href: `${base}/journal`, label: "日誌", Icon: BookHeart, match: (p: string) => p.startsWith(`${base}/journal`) },
    { href: `${base}/progress`, label: "進度", Icon: ChartNoAxesColumn, match: (p: string) => p.startsWith(`${base}/progress`) || p.startsWith(`${base}/review`) || p.startsWith(`${base}/quiz`) },
  ];

  const chatUnread = unreadCount(state, roomId, ["chat"]);
  // 特別主題（Plus）：覆蓋這個房間裡的主色與背景
  const theme = getTheme(room.theme);

  return (
    <div
      data-room-theme={theme?.id}
      data-room-shell=""
      className={cn(
        "min-h-dvh",
        theme && "room-themed",
        // 頁面裡 sticky 的標頭（例如聊天）往下讓出頂部列的高度
        tabRoot && !onHome && "[&_.sticky.top-0]:top-[var(--room-top)] [&_.sticky.top-14]:top-[calc(3.5rem+var(--room-top))]",
      )}
      style={
        {
          ...(theme ? themeStyle(theme) : {}),
          paddingBottom: bottomH + 16,
          // 主分頁：讓出頂部列；房間首頁：封面直接延伸到狀態列下面；子頁：讓出狀態列（瀏海機）
          paddingTop: tabRoot && !onHome ? "var(--room-top)" : onHome ? undefined : "env(safe-area-inset-top)",
          ["--room-bottom" as string]: `${bottomH}px`,
          ["--room-top" as string]: tabRoot && !onHome ? "calc(3rem + env(safe-area-inset-top))" : "0px",
        } as React.CSSProperties
      }
    >
      {tabRoot && (
        <div
          className={cn(
            "pointer-events-none fixed inset-x-0 top-0 z-30 pt-[env(safe-area-inset-top)] transition-[background-color,box-shadow,backdrop-filter] duration-200",
            solid ? "bg-mist/95 backdrop-blur-md" : "bg-transparent",
            // 聊天自己有 sticky 標頭接在下面，接成一整塊，不畫分隔線
            solid && !pathname.endsWith("/chat") && "shadow-[0_1px_0_var(--color-line)]",
          )}
        >
          <div className={cn("mx-auto flex max-w-lg items-center gap-2 px-3", onHome ? "h-16" : "h-12")}>
            <Link
              href="/rooms"
              prefetch
              aria-label="回到旅程（我的房間）"
              className="press pointer-events-auto inline-flex h-9 shrink-0 items-center gap-0.5 rounded-full bg-white pr-3.5 pl-1.5 text-[14px] font-semibold text-ink-700 shadow-[var(--shadow-card)]"
            >
              <ChevronLeft size={20} strokeWidth={2.4} aria-hidden />
              旅程
            </Link>
            {solid && onHome && <span className="anim-in min-w-0 truncate text-[14px] font-semibold text-ink-900">{room.name}</span>}
          </div>
        </div>
      )}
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
