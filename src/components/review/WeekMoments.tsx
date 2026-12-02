"use client";

import { Heart, Sailboat } from "lucide-react";
import Link from "next/link";
import { CountUp } from "@/components/motion";
import { Card, IconTile } from "@/components/ui/App";
import { ProfileAvatar } from "@/components/ui/Avatar";
import { Photo } from "@/components/ui/Photo";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { formatDateLong } from "@/lib/dates";
import { formatAmount, formatPercent } from "@/lib/format";
import { getProfile, likesOf } from "@/lib/selectors";
import type { JournalEntry, PrototypeState, Room, TaskRecord } from "@/lib/types";

/** 這週共同進度增加了多少 */
export function SharedGain({ room, gain }: { room: Room; gain: number }) {
  const ratio = room.goalTarget > 0 ? gain / room.goalTarget : 0;
  const decimals = Number.isInteger(gain) ? 0 : 1;
  return (
    <Card className="flex items-center gap-3">
      <IconTile icon={Sailboat} tone="leaf" size="lg" />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-ink-500">這週大家讓船前進了</p>
        <p className="text-[22px] leading-tight font-extrabold text-ink-900">
          {room.goalUnit === "分鐘" ? formatAmount(gain, room.goalUnit) : <CountUp value={gain} decimals={decimals} suffix={` ${room.goalUnit}`} />}
        </p>
        {room.goalMode !== "individual" && room.goalTarget > 0 && (
          <div className="mt-1.5 flex items-center gap-2">
            <ProgressBar ratio={ratio} size="sm" className="flex-1" label="佔共同目標" />
            <span className="tabular text-[12px] text-ink-500">目標的 {formatPercent(ratio)}</span>
          </div>
        )}
      </div>
    </Card>
  );
}

/** 這週的照片：三欄格線，點了放大 */
export function WeekPhotos({ s, photos }: { s: PrototypeState; photos: TaskRecord[] }) {
  return (
    <ul className="grid grid-cols-3 gap-2">
      {photos.slice(0, 9).map((r) => {
        const profile = getProfile(s, r.userId);
        return (
          <li key={r.id} className="anim-in relative">
            <Photo refValue={r.photo} alt={`${profile?.displayName ?? ""} ${formatDateLong(r.recordDate)} 的照片`} className="aspect-square w-full" />
            <ProfileAvatar profile={profile} size="sm" className="pointer-events-none absolute bottom-1.5 left-1.5 ring-2 ring-white" />
          </li>
        );
      })}
    </ul>
  );
}

/** 這週的心得精選（愛心多的在前） */
export function WeekHighlights({ s, roomId, entries }: { s: PrototypeState; roomId: string; entries: JournalEntry[] }) {
  return (
    <ul className="space-y-2.5">
      {entries.slice(0, 3).map((j) => {
        const profile = getProfile(s, j.userId);
        const likes = likesOf(s, "journal", j.id).length;
        return (
          <li key={j.id}>
            <Link href={`/r/${roomId}/journal`} className="press block">
              <Card className="space-y-2">
                <div className="flex items-center gap-2.5">
                  <ProfileAvatar profile={profile} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-ink-900">{profile?.displayName ?? "夥伴"}</span>
                  <span className="text-[12px] text-ink-500">{formatDateLong(j.entryDate)}</span>
                </div>
                <p className="line-clamp-3 text-[15px] leading-relaxed whitespace-pre-line text-ink-700">{j.content}</p>
                {likes > 0 && (
                  <p className="flex items-center gap-1 text-[13px] text-coral-700">
                    <Heart size={14} className="fill-current" aria-hidden />
                    {likes}
                  </p>
                )}
              </Card>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
