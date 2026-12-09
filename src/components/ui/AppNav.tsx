"use client";

import { Camera, Sailboat } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUnseenCount } from "@/components/friends/useFriends";
import { ProfileAvatar } from "@/components/ui/Avatar";
import { cn } from "@/lib/cn";
import { getProfile } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import { haptics } from "@/lib/haptics";

/** 顯示 App 層底部導覽的頁面（房間裡有自己的 RoomShell 導覽，不顯示） */
const SHOW_ON = new Set(["/snap", "/rooms", "/me", "/explore"]);

export function showAppNav(pathname: string | null): boolean {
  if (!pathname) return false;
  const p = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  return SHOW_ON.has(p);
}

/**
 * App 層底部導覽：旅程｜（大大的）快門｜我。
 * 自己會在內容最後放一塊同高的空白，頁面不用另外留底；需要貼底的頁面可用 var(--app-nav-h)。
 */
export function AppNav() {
  const pathname = usePathname();
  const { state } = usePrototype();
  const unseen = useUnseenCount();
  if (!showAppNav(pathname)) return null;
  const me = getProfile(state, state.currentUserId);
  const at = (p: string) => pathname === p || pathname === `${p}/`;
  const onSnap = at("/snap");

  return (
    <>
      <div aria-hidden className="h-[var(--app-nav-h)]" />
      <nav
        aria-label="主要導覽"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30"
      >
        <div className="pb-safe pointer-events-auto mx-auto max-w-lg rounded-t-[2rem] bg-white/90 shadow-[0_-6px_24px_rgb(20_60_110/0.08)] backdrop-blur-md">
          <ul className="grid h-[4.25rem] grid-cols-3 items-center px-6">
            <li className="flex justify-center">
              <NavLink
                href="/rooms"
                label="旅程"
                active={at("/rooms") || at("/explore")}
              >
                <Sailboat size={24} strokeWidth={2.2} aria-hidden />
              </NavLink>
            </li>
            <li className="flex justify-center">
              {onSnap ? (
                /* 相機頁：快門在方框下緣。快門被捲出畫面時（<html data-shutter-away>），
                   這顆「回到相機」鍵用 CSS 淡入放大；點一下平滑捲回相機 */
                <button
                  type="button"
                  aria-label="回到相機"
                  onClick={() => {
                    haptics.light();
                    window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
                  }}
                  className="nav-shutter press bg-snap relative -mt-9 inline-flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full text-white shadow-[0_10px_24px_rgb(31_149_242/0.42)] ring-[5px] ring-mist focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sea-500"
                >
                  <Camera size={30} strokeWidth={2.2} aria-hidden />
                </button>
              ) : (
                <Link
                  href="/snap"
                  aria-label={
                    unseen
                      ? `快門：拍一張（${unseen} 位朋友有新照片）`
                      : "快門：拍一張"
                  }
                  className="press bg-snap relative -mt-9 inline-flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full text-white shadow-[0_10px_24px_rgb(31_149_242/0.42)] ring-[5px] ring-mist focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sea-500"
                >
                  <Camera size={30} strokeWidth={2.2} aria-hidden />
                  {unseen > 0 && (
                    <span
                      aria-hidden
                      className="absolute top-0.5 right-0.5 h-3.5 w-3.5 rounded-full bg-coral-400 ring-[3px] ring-white"
                    />
                  )}
                </Link>
              )}
            </li>
            <li className="flex justify-center">
              <NavLink href="/me" label="我" active={at("/me")}>
                <ProfileAvatar
                  profile={me}
                  size="sm"
                  className={cn(
                    "ring-2 transition-shadow",
                    at("/me") ? "ring-sea-500" : "ring-transparent"
                  )}
                />
              </NavLink>
            </li>
          </ul>
        </div>
      </nav>
    </>
  );
}

function NavLink({
  href,
  label,
  active,
  onClick,
  children,
}: {
  href: string;
  label: string;
  active: boolean;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "press flex min-h-12 min-w-16 flex-col items-center justify-center gap-0.5 rounded-2xl text-[12px] font-bold focus-visible:outline-2 focus-visible:outline-sea-500",
        active ? "text-sea-600" : "text-ink-500"
      )}
    >
      {children}
      <span>{label}</span>
    </Link>
  );
}
