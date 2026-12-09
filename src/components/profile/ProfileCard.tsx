"use client";

import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { PlusBadge } from "@/components/plus/PlusBadge";
import { StreakSheet } from "@/components/streak/StreakSheet";
import { ProfileAvatar } from "@/components/ui/Avatar";
import { Sheet } from "@/components/ui/Sheet";
import { planOf } from "@/lib/plans";
import { bestStreak, getMyRooms } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Profile } from "@/lib/types";
import { ProfileForm } from "./ProfileForm";

/**
 * 設定頁最上面的個人卡片（像 iOS 設定的 Apple ID 那一格）：
 * 頭像、名字、一句話；點一下編輯。下面三個小數字（連續天數、旅程、照片）。
 */
export function ProfileCard({ profile }: { profile: Profile }) {
  const { state } = usePrototype();
  const [editing, setEditing] = useState(false);
  const [streakOpen, setStreakOpen] = useState(false);

  const best = bestStreak(state);
  const journeys = getMyRooms(state).length;
  const photos = state.records.filter((r) => r.userId === profile.id && (r.photo || r.startPhoto)).length;

  return (
    <section className="anim-in overflow-hidden rounded-[1.5rem] bg-white shadow-[var(--shadow-card)]">
      <button type="button" onClick={() => setEditing(true)} className="flex w-full items-center gap-3.5 px-4 py-4 text-left active:bg-sand-100">
        <ProfileAvatar profile={profile} size="lg" className="h-16 w-16 text-2xl" />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[20px] leading-tight font-bold text-ink-900">{profile.displayName}</span>
            {planOf(profile) === "plus" && <PlusBadge />}
          </span>
          <span className="mt-0.5 block truncate text-[14px] text-ink-500">{profile.bio || "頭像、名字、一句話介紹"}</span>
        </span>
        <ChevronRight size={18} strokeWidth={2.4} className="shrink-0 text-ink-300" aria-hidden />
      </button>

      <div className="mx-4 h-px bg-line" aria-hidden />
      <div className="grid grid-cols-3 py-2.5 text-center">
        <Stat
          emoji="🔥"
          value={best.days}
          label="連續天數"
          onClick={best.roomId ? () => setStreakOpen(true) : undefined}
        />
        <Stat emoji="⛵" value={journeys} label="段旅程" />
        <Stat emoji="📸" value={photos} label="張照片" />
      </div>

      <Sheet open={editing} onClose={() => setEditing(false)} title="編輯個人資料">
        {editing && <ProfileForm key={profile.id} profile={profile} onSaved={() => setEditing(false)} />}
      </Sheet>
      <StreakSheet roomId={best.roomId} open={streakOpen} onClose={() => setStreakOpen(false)} />
    </section>
  );
}

function Stat({ emoji, value, label, onClick }: { emoji: string; value: number; label: string; onClick?: () => void }) {
  const inner = (
    <>
      <span className="tabular block text-[18px] leading-tight font-bold text-ink-900">
        <span className="mr-1 text-[15px]" aria-hidden>
          {emoji}
        </span>
        {value}
      </span>
      <span className="mt-0.5 block text-[12px] text-ink-500">{label}</span>
    </>
  );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className="flex flex-col items-center rounded-xl py-1 active:bg-sand-100">
        {inner}
      </button>
    );
  return <div className="flex flex-col items-center py-1">{inner}</div>;
}
