"use client";

/* eslint-disable @next/next/no-img-element -- 簽名網址與 data URL 不適合 next/image */
import { Heart, Trophy, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { CoverArt } from "@/components/art";
import { seeded } from "@/components/social/fun-motion";
import { StreakChip } from "@/components/streak/StreakBadge";
import { ThemeArt } from "@/components/themes/ThemeArt";
import { getTheme } from "@/components/themes/themes";
import { ProfileAvatar } from "@/components/ui/Avatar";
import { cn } from "@/lib/cn";
import { usePhotoUrl } from "@/lib/photos";
import { getRoomMembers, roomStreak, snapFeed, teamToday, type TeamMemberToday } from "@/lib/selectors";
import { todayCounted } from "@/lib/streak-celebrate";
import type { PrototypeState, Room } from "@/lib/types";
import { markRoomSeen, useLastSeen } from "./useLastSeen";

/** 從沒打開過的房間：別人 24 小時內有新照片才算「新」 */
const FRESH_MS = 24 * 60 * 60 * 1000;
/** 愛心最多顯示幾顆，其餘用 +n */
const MAX_HEARTS = 5;

/** 方塊上半部：封面照片 → 特別主題 → 房間最新一張照片 → 插畫 */
function TileImage({ room, latestPhoto }: { room: Room; latestPhoto: string | null }) {
  const theme = getTheme(room.theme);
  const ref = room.coverPhoto || (theme ? null : latestPhoto);
  const url = usePhotoUrl(ref);
  if (!ref && theme) return <ThemeArt theme={theme.id} className="h-full w-full" />;
  if (!ref) return <CoverArt cover={room.cover} className="h-full w-full rounded-none" />;
  if (!url) return <span className="block h-full w-full animate-pulse bg-sand-200" aria-hidden />;
  return <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" draggable={false} />;
}

/** 一顆愛心：完成＝實心、進行中＝半顆、休息＝淡色實心、還沒開始＝空心 */
function MemberHeart({ status }: { status: TeamMemberToday["status"] }) {
  const half = status === "in_progress" || status === "active";
  const full = status === "done";
  return (
    <span className="relative inline-flex h-3.5 w-3.5 shrink-0" aria-hidden>
      <Heart
        size={14}
        strokeWidth={2.4}
        className={cn("absolute inset-0", full ? "fill-pink-400 text-pink-400" : status === "resting" ? "fill-sand-300 text-sand-300" : "text-ink-300")}
      />
      {half && (
        <span className="absolute inset-y-0 left-0 w-1/2 overflow-hidden">
          <Heart size={14} strokeWidth={2.4} className="fill-pink-400 text-pink-400" />
        </span>
      )}
    </span>
  );
}

function Hearts({ team, roomName }: { team: TeamMemberToday[]; roomName: string }) {
  if (!team.length) return null;
  const done = team.filter((t) => t.status === "done").length;
  const going = team.filter((t) => t.status === "in_progress" || t.status === "active").length;
  const extra = team.length - MAX_HEARTS;
  return (
    <span
      role="img"
      aria-label={`${roomName} 今天 ${team.length} 人：${done} 人完成${going ? `、${going} 人進行中` : ""}`}
      className="flex items-center gap-0.5"
    >
      {team.slice(0, MAX_HEARTS).map((t) => (
        <MemberHeart key={t.member.userId} status={t.status} />
      ))}
      {extra > 0 && <span className="tabular ml-0.5 text-[11px] font-bold text-ink-500">+{extra}</span>}
    </span>
  );
}

/** 膠帶顏色（依房間 id 固定） */
const TAPES = ["bg-sun-400/60", "bg-sea-300/60", "bg-leaf-300/70", "bg-sun-400/45"];

/** 計時中的小碼錶貼紙：指針會轉（減少動態時停住） */
function StopwatchSticker({ runners }: { runners: number }) {
  return (
    <span
      className="pp-pop absolute top-2 left-2 z-10 inline-flex h-9 items-center gap-1 rounded-full bg-sea-500 py-1 pr-2.5 pl-1 text-white shadow-[var(--shadow-float)] ring-2 ring-white"
      style={{ rotate: "-8deg" }}
      role="img"
      aria-label={`${runners} 人正在計時`}
    >
      <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-white" aria-hidden>
        {/* 錶冠 */}
        <span className="absolute -top-1 left-1/2 h-1.5 w-2 -translate-x-1/2 rounded-sm bg-white" />
        <span className="absolute inset-1 rounded-full ring-2 ring-sea-500" />
        <span className="pp-hand absolute inset-1">
          <span className="absolute top-[3px] left-1/2 h-[7px] w-[2px] -translate-x-1/2 rounded-full bg-sea-600" />
        </span>
        <span className="relative h-1 w-1 rounded-full bg-sea-600" />
      </span>
      <span className="tabular text-[14px] font-bold">{runners}</span>
    </span>
  );
}

/** 成員頭像從照片下緣探出頭（最多 4 個＋n） */
function PeekingHeads({ state, roomId }: { state: PrototypeState; roomId: string }) {
  const members = getRoomMembers(state, roomId);
  if (members.length < 2) return null;
  const shown = members.slice(0, 4);
  const extra = members.length - shown.length;
  return (
    <span className="absolute right-2 -bottom-3.5 z-10 flex items-center" aria-hidden>
      {shown.map((m, i) => (
        <ProfileAvatar
          key={m.userId}
          profile={m.profile}
          size="sm"
          className={cn("rounded-full ring-2 ring-white", i > 0 && "-ml-2")}
        />
      ))}
      {extra > 0 && (
        <span className="tabular -ml-2.5 inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-sand-100 px-1 text-[11px] font-bold text-ink-700 ring-2 ring-white">
          +{extra}
        </span>
      )}
    </span>
  );
}

/**
 * 旅程頁的房間拍立得（v10）：像貼在牆上的拍立得照片，每張依房間 id 固定歪一點（-3°～3°）、頂端一條膠帶。
 * - 照片：封面 → 房間最新一張照片 → 插畫；比例依 id 在方形與 4:5 間變化，兩欄錯開時更像手貼的
 * - 「新」：別人在我上次點進來之後有新照片 → 會輕輕搖擺的黃色貼紙
 * - 計時中：照片左下角的小碼錶貼紙（指針在轉）
 * - 成員頭像從照片右下緣探出頭；下方白邊寫房名＋連續天數＋今天每個人的小愛心
 * 整張是連結（stretched link）；action 是右下角另外可點的小圓鈕（封存／取消封存）。
 */
export function RoomTile({
  state,
  room,
  dimmed = false,
  action,
}: {
  state: PrototypeState;
  room: Room;
  dimmed?: boolean;
  action?: React.ReactNode;
}) {
  const ended = room.status === "ended";
  const href = ended ? `/r/${room.id}/summary` : `/r/${room.id}`;
  const feed = snapFeed(state, room.id);
  const latestPhoto = feed[0]?.photo ?? null;
  const lastSeen = useLastSeen(room.id);
  const othersLatest = feed.find((p) => p.userId !== state.currentUserId);
  const isNew =
    !dimmed &&
    !!othersLatest &&
    (lastSeen ? othersLatest.createdAt > lastSeen : Date.now() - new Date(othersLatest.createdAt).getTime() < FRESH_MS);
  const runners = ended ? 0 : state.sessions.filter((x) => x.roomId === room.id && x.status === "running").length;
  const team = ended ? [] : teamToday(state, room.id);

  const tilt = (seeded(room.id) * 6 - 3).toFixed(1);
  const tapeTilt = (seeded(room.id, 7) * 16 - 8).toFixed(1);
  const theme = getTheme(room.theme);
  const tape = theme ? "" : TAPES[Math.floor(seeded(room.id, 3) * TAPES.length)];
  const tall = seeded(room.id, 11) > 0.5;

  return (
    <li
      style={{ rotate: `${tilt}deg` }}
      className={cn(
        "relative rounded-[10px] bg-white p-2 pb-3 shadow-[var(--shadow-card)] transition-[scale,rotate,box-shadow] duration-200 ease-[var(--ease-out-soft)]",
        "has-[a:active]:scale-[0.96] has-[a:active]:shadow-[var(--shadow-press)] has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-sea-500",
        "hover:shadow-[var(--shadow-float)]",
        dimmed && "bg-white/75",
      )}
    >
      {/* 膠帶 */}
      <span
        className={cn("absolute -top-2.5 left-1/2 z-10 h-5 w-16 -translate-x-1/2 rounded-[3px] shadow-[0_1px_2px_rgb(20_60_110/0.08)] backdrop-blur-[1px]", tape)}
        style={{ rotate: `${tapeTilt}deg`, ...(theme ? { backgroundColor: theme.tape } : {}) }}
        aria-hidden
      />

      <div className="relative">
        <div
          className={cn(
            "relative overflow-hidden rounded-[6px] bg-sand-200",
            tall ? "aspect-[4/5]" : "aspect-square",
            dimmed && "opacity-55 grayscale-[0.5]",
          )}
        >
          <TileImage room={room} latestPhoto={latestPhoto} />
        </div>
        {runners > 0 && <StopwatchSticker runners={runners} />}
        {!dimmed && !ended && <PeekingHeads state={state} roomId={room.id} />}
      </div>

      {isNew && (
        <span
          className="pp-wiggle absolute -top-3 -right-3 z-20 inline-flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-white bg-sun-400 text-[15px] font-black text-ink-900 shadow-[var(--shadow-float)]"
          aria-hidden
        >
          新
        </span>
      )}

      <div className="px-1 pt-4">
        <Link
          href={href}
          onClick={() => markRoomSeen(room.id)}
          className={cn(
            "line-clamp-2 text-[16px] leading-snug font-extrabold tracking-wide outline-none after:absolute after:inset-0 after:rounded-[10px]",
            dimmed ? "text-ink-500" : "text-ink-900",
          )}
          aria-label={`${room.name}${isNew ? "，有新照片" : ""}${runners ? `，${runners} 人計時中` : ""}`}
        >
          {room.name}
        </Link>
        <div className="mt-1.5 flex min-h-5 items-center gap-2">
          {ended ? (
            <span className="inline-flex items-center gap-1 text-[13px] font-bold text-leaf-600">
              <Trophy size={15} aria-hidden />
              抵達了
            </span>
          ) : (
            !dimmed && <StreakChip days={roomStreak(state, room.id)} lit={todayCounted(state, room.id)} className="shrink-0" />
          )}
          {team.length > 0 && <Hearts team={team} roomName={room.name} />}
          {action && <span className="relative z-10 -my-2 ml-auto flex">{action}</span>}
        </div>
      </div>
    </li>
  );
}

/** 方塊底部右側的小圓鈕（封存／取消封存） */
export function TileAction({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="press relative inline-flex h-8 w-8 items-center justify-center rounded-full bg-sand-100 text-ink-500 before:absolute before:-inset-1 before:content-[''] focus-visible:outline-2 focus-visible:outline-sea-500"
    >
      <Icon size={16} aria-hidden />
    </button>
  );
}
