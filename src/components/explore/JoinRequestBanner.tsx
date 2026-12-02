"use client";

import { ChevronRight, UserPlus } from "lucide-react";
import Link from "next/link";
import { ProfileAvatar } from "@/components/ui/Avatar";
import { IconTile } from "@/components/ui/App";
import { isAdmin, pendingJoinRequests } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";

/** 房間首頁：房主有待審核的加入申請時，顯示「n 人申請加入」小卡 → 房間設定的審核區；否則不畫 */
export function JoinRequestBanner({ roomId }: { roomId: string }) {
  const { state } = usePrototype();
  if (!isAdmin(state, roomId)) return null;
  const list = pendingJoinRequests(state, roomId);
  if (!list.length) return null;
  const shown = list.slice(0, 3);
  const names = shown.map((j) => j.profile?.displayName ?? "新朋友").join("、");

  return (
    <Link
      href={`/r/${roomId}/settings#requests`}
      className="press anim-in flex min-h-16 items-center gap-3 rounded-3xl bg-white p-3 pr-2 shadow-[var(--shadow-card)] focus-visible:outline-2 focus-visible:outline-sea-500"
    >
      <IconTile icon={UserPlus} tone="sun" />
      <span className="min-w-0 flex-1">
        <span className="tabular block text-[15px] font-bold text-ink-900">{list.length} 人申請加入</span>
        <span className="block truncate text-[13px] text-ink-500">
          {names}
          {list.length > shown.length ? " 等人" : ""}・點一下審核
        </span>
      </span>
      <span className="flex shrink-0 -space-x-2">
        {shown.map((j) => (
          <ProfileAvatar key={j.id} profile={j.profile} size="sm" className="rounded-full ring-2 ring-white" />
        ))}
      </span>
      <ChevronRight size={18} className="shrink-0 text-ink-300" aria-hidden />
    </Link>
  );
}
