"use client";

/* eslint-disable @next/next/no-img-element -- 簽名網址與 data URL 不適合 next/image */
import { Heart, Timer, Trophy, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { CoverArt } from "@/components/art";
import { StreakChip } from "@/components/streak/StreakBadge";
import { cn } from "@/lib/cn";
import { usePhotoUrl } from "@/lib/photos";
import { roomStreak, snapFeed, teamToday, type TeamMemberToday } from "@/lib/selectors";
import { todayCounted } from "@/lib/streak-celebrate";
import type { PrototypeState, Room } from "@/lib/types";
import { markRoomSeen, useLastSeen } from "./useLastSeen";

/** 從沒打開過的房間：別人 24 小時內有新照片才算「新」 */
const FRESH_MS = 24 * 60 * 60 * 1000;
/** 愛心最多顯示幾顆，其餘用 +n */
const MAX_HEARTS = 5;

/** 方塊上半部：封面照片 → 房間最新一張照片 → 插畫 */
function TileImage({ room, latestPhoto }: { room: Room; latestPhoto: string | null }) {
  const ref = room.coverPhoto || latestPhoto;
  const url = usePhotoUrl(ref);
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

/**
 * 旅程頁的房間方塊（像 PicPet 的寵物卡）：上面方形大圖，下面連續天數＋房名＋今天每個人的小愛心。
 * - 「新」：別人在我上次點進來之後有新照片（上次點進來的時間存在 localStorage，點方塊時更新）
 * - 計時中：有人正在計時 → 圖片外框亮起＋左上角「⏱ n」
 * 整張是連結（stretched link）；action 是底部右側另外可點的小圓鈕（封存／取消封存）。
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

  return (
    <li
      className={cn(
        "relative rounded-[28px] bg-white p-1.5 shadow-[var(--shadow-card)] transition-[scale,box-shadow] duration-150 ease-[var(--ease-out-soft)]",
        "has-[a:active]:scale-[0.96] has-[a:active]:shadow-[var(--shadow-press)] has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-sea-500",
        dimmed && "bg-white/70",
      )}
    >
      <div
        className={cn(
          "relative aspect-square overflow-hidden rounded-[22px] bg-sand-200",
          runners > 0 && "ring-[3px] ring-coral-400 ring-offset-2 ring-offset-white",
          dimmed && "opacity-55 grayscale-[0.5]",
        )}
      >
        <TileImage room={room} latestPhoto={latestPhoto} />
      </div>

      {isNew && (
        <span className="anim-in absolute top-0 right-0 z-10 inline-flex h-7 min-w-7 items-center justify-center rounded-full border-2 border-white bg-coral-700 px-2 text-[13px] font-bold text-white shadow-[var(--shadow-float)]">
          新
        </span>
      )}
      {runners > 0 && (
        <span
          className="absolute top-3.5 left-3.5 inline-flex h-7 items-center gap-1 rounded-full bg-white/90 pr-2.5 pl-2 text-[12px] font-bold text-coral-700 shadow-[var(--shadow-press)] backdrop-blur"
          role="img"
          aria-label={`${runners} 人正在計時`}
        >
          <span className="relative flex h-2 w-2" aria-hidden>
            <span className="absolute inset-0 animate-ping rounded-full bg-coral-400 opacity-75" />
            <span className="relative h-2 w-2 rounded-full bg-coral-400" />
          </span>
          <Timer size={14} strokeWidth={2.4} aria-hidden />
          <span className="tabular">{runners}</span>
        </span>
      )}

      <div className="px-1.5 pt-2 pb-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          {ended ? (
            <Trophy size={16} className="shrink-0 text-leaf-600" aria-label="已抵達" />
          ) : (
            !dimmed && <StreakChip days={roomStreak(state, room.id)} lit={todayCounted(state, room.id)} className="shrink-0" />
          )}
          <Link
            href={href}
            onClick={() => markRoomSeen(room.id)}
            className={cn(
              "min-w-0 flex-1 truncate text-[15px] font-bold outline-none after:absolute after:inset-0 after:rounded-[28px]",
              dimmed ? "text-ink-500" : "text-ink-900",
            )}
            aria-label={`${room.name}${isNew ? "，有新照片" : ""}${runners ? `，${runners} 人計時中` : ""}`}
          >
            {room.name}
          </Link>
        </div>
        <div className="mt-1.5 flex h-4 items-center justify-between gap-2">
          {team.length > 0 ? <Hearts team={team} roomName={room.name} /> : <span className="text-[12px] font-medium text-ink-300">{ended ? "抵達了" : ""}</span>}
          {action && <span className="relative z-10 -my-2.5 -mr-0.5 flex">{action}</span>}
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
