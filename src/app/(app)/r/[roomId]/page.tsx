"use client";

import { ChevronRight, Trophy } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { JoinRequestBanner } from "@/components/explore/JoinRequestBanner";
import { ActivityFeed } from "@/components/home/ActivityFeed";
import { SnapCarousel } from "@/components/feed/SnapCarousel";
import { ReviewCard } from "@/components/review/ReviewCard";
import { MissionSummary } from "@/components/home/MissionSummary";
import { QuickStart } from "@/components/home/QuickStart";
import { RoomHeader } from "@/components/home/RoomHeader";
import { SharedProgress } from "@/components/home/SharedProgress";
import { SoloProgress } from "@/components/home/SoloProgress";
import { TeamBoard, teamSummary } from "@/components/home/TeamBoard";
import { NotifyToaster } from "@/components/notify/NotifyToaster";
import { StreakButton } from "@/components/streak/StreakBadge";
import { IconTile, Pill, SectionTitle } from "@/components/ui/App";
import { Page } from "@/components/ui/Layout";
import { getRoom, getRoomMembers, roomActivities, roomProgress, snapFeed, teamToday } from "@/lib/selectors";
import { useStreakCelebration } from "@/lib/streak-celebrate";
import { usePrototype } from "@/lib/store/prototype-store";

/**
 * 房間首頁（C-1，PRD §12.1，v5）。RoomShell 已處理找不到房間／非成員。
 * 分兩塊說清楚：「今天團隊」＝每個人今天該做的完成了沒；「旅程累積」＝整段旅程大家一起推的船。
 */
export default function RoomHomePage() {
  const { roomId } = useParams<{ roomId: string }>();
  const { state } = usePrototype();
  useStreakCelebration(roomId);
  const room = getRoom(state, roomId);
  if (!room) return null;

  const ended = room.status === "ended";
  const progress = roomProgress(state, roomId);
  const memberCount = getRoomMembers(state, roomId).length;
  const team = ended ? [] : teamToday(state, roomId);
  const photoCount = snapFeed(state, roomId).length;

  return (
    <Page>
      <NotifyToaster roomId={roomId} />
      <RoomHeader room={room} badge={!ended ? <StreakButton roomId={roomId} /> : undefined} />

      <div className="space-y-3">
        <JoinRequestBanner roomId={roomId} />
        {ended && (
          <div className="flex items-center gap-3 rounded-3xl bg-leaf-100 p-4 shadow-[var(--shadow-card)]">
            <IconTile icon={Trophy} tone="leaf" solid size="lg" />
            <p className="min-w-0 flex-1 text-[17px] font-bold text-ink-900">旅程完成</p>
            <Link
              href={`/r/${roomId}/summary`}
              className="inline-flex h-11 shrink-0 items-center gap-1 rounded-full bg-leaf-500 pr-3 pl-4 text-[15px] font-semibold text-white transition-transform active:scale-95"
            >
              看成果
              <ChevronRight size={18} aria-hidden />
            </Link>
          </div>
        )}
        <MissionSummary room={room} />
      </div>

      {!ended && (
        <>
          <SectionTitle
            action={
              <Pill tone={team.length > 0 && team.every((t) => t.status === "done") ? "leaf" : "sand"} className="tabular">
                {teamSummary(team)}
              </Pill>
            }
          >
            今天團隊
          </SectionTitle>
          <TeamBoard room={room} />

          <SectionTitle
            action={
              <Link
                href={`/r/${roomId}/tasks`}
                className="inline-flex h-8 items-center gap-0.5 rounded-full pr-1 pl-2.5 text-[13px] font-medium text-sea-600 active:bg-sea-50"
              >
                全部
                <ChevronRight size={16} aria-hidden />
              </Link>
            }
          >
            快速開始
          </SectionTitle>
          <QuickStart roomId={roomId} />
        </>
      )}

      <SectionTitle>旅程累積</SectionTitle>
      <div className="mb-3">
        <ReviewCard roomId={roomId} />
      </div>
      {progress.enabled ? (
        <>
          <SharedProgress room={room} progress={progress} memberCount={memberCount} />
          {!ended && (
            <p className="mt-2 px-1 text-[13px] leading-relaxed text-ink-500">
              做完自己今天的任務＝今天這格打勾；船要靠整段旅程大家一起累積，才會抵達終點。
            </p>
          )}
        </>
      ) : (
        <SoloProgress room={room} />
      )}

      <SectionTitle
        action={
          photoCount > 1 ? (
            <span className="text-[13px] font-medium text-ink-500">
              <span className="tabular">{photoCount}</span> 張・左右滑 →
            </span>
          ) : undefined
        }
      >
        大家的瞬間
      </SectionTitle>
      <div className="mb-4">
        <SnapCarousel roomId={roomId} />
      </div>
      <SectionTitle>動態</SectionTitle>
      <ActivityFeed activities={roomActivities(state, roomId, 15)} />
    </Page>
  );
}
