"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";
import { PlusBadge } from "@/components/plus/PlusBadge";
import { StreakSheet } from "@/components/streak/StreakSheet";
import { Sheet } from "@/components/ui/Sheet";
import { cn } from "@/lib/cn";
import { planOf } from "@/lib/plans";
import { bestStreak, getMyRooms } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Profile } from "@/lib/types";
import { AvatarEditor } from "./AvatarEditor";
import { ProfileForm } from "./ProfileForm";

/** 小膠囊：表情＋數字＋短字 */
function Chip({ emoji, value, label, className, onClick }: { emoji: string; value: number; label: string; className: string; onClick?: () => void }) {
  const inner = (
    <>
      <span aria-hidden>{emoji}</span>
      <span className="tabular text-[17px] font-black">{value}</span>
      <span className="text-[13px] font-bold opacity-80">{label}</span>
    </>
  );
  const cls = cn("inline-flex h-11 items-center gap-1.5 rounded-full px-3.5", className);
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={cn("press", cls)}>
        {inner}
      </button>
    );
  return <span className={cls}>{inner}</span>;
}

/** 「我」頁頂部：大頭像、名字、一句話介紹、三個小統計、編輯 */
export function ProfileHeader({ profile }: { profile: Profile }) {
  const { state } = usePrototype();
  const [editing, setEditing] = useState(false);
  const [streakOpen, setStreakOpen] = useState(false);

  const best = bestStreak(state);
  const journeys = getMyRooms(state).length;
  const photos = state.records.filter((r) => r.userId === profile.id && (r.photo || r.startPhoto)).length;

  return (
    <section className="flex flex-col items-center pt-4 text-center">
      <AvatarEditor profile={profile} name={profile.displayName} tone={profile.avatarTone} compact />
      <div className="mt-4 flex max-w-full items-center gap-2">
        <h1 className="min-w-0 truncate text-[28px] leading-tight font-black text-ink-900">{profile.displayName}</h1>
        {planOf(profile) === "plus" && <PlusBadge />}
      </div>
      {profile.bio ? (
        <p className="mt-1 max-w-xs text-[15px] leading-relaxed text-ink-500">{profile.bio}</p>
      ) : (
        <button type="button" onClick={() => setEditing(true)} className="mt-1 text-[15px] font-semibold text-sea-600">
          寫一句話介紹自己
        </button>
      )}

      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Chip
          emoji="🔥"
          value={best.days}
          label="天"
          className="bg-coral-100 text-coral-700"
          onClick={best.roomId ? () => setStreakOpen(true) : undefined}
        />
        <Chip emoji="⛵" value={journeys} label="段旅程" className="bg-sea-100 text-sea-700" />
        <Chip emoji="📸" value={photos} label="張照片" className="bg-sun-100 text-sun-700" />
      </div>

      <button
        type="button"
        onClick={() => setEditing(true)}
        className="press mt-5 inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[15px] font-bold text-ink-700 shadow-[var(--shadow-card)]"
      >
        <Pencil size={17} aria-hidden />
        編輯個人資料
      </button>

      <Sheet open={editing} onClose={() => setEditing(false)} title="編輯個人資料">
        {editing && <ProfileForm key={profile.id} profile={profile} onSaved={() => setEditing(false)} />}
      </Sheet>
      <StreakSheet roomId={best.roomId} open={streakOpen} onClose={() => setStreakOpen(false)} />
    </section>
  );
}
