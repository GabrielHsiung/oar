"use client";

import { ChevronRight, Trophy } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ActivityFeed } from "@/components/home/ActivityFeed";
import { MemberStatusList } from "@/components/home/MemberStatusList";
import { MissionSummary } from "@/components/home/MissionSummary";
import { QuickStart } from "@/components/home/QuickStart";
import { RoomHeader } from "@/components/home/RoomHeader";
import { SharedProgress } from "@/components/home/SharedProgress";
import { SoloProgress } from "@/components/home/SoloProgress";
import { NotifyToaster } from "@/components/notify/NotifyToaster";
import { IconTile, SectionTitle } from "@/components/ui/App";
import { Page } from "@/components/ui/Layout";
import { getRoom, membersToday, roomActivities, roomProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";

/** 房間首頁（C-1，PRD §12.1，Design v2）。RoomShell 已處理找不到房間／非成員 */
export default function RoomHomePage() {
  const { roomId } = useParams<{ roomId: string }>();
  const { state } = usePrototype();
  const room = getRoom(state, roomId);
  if (!room) return null;

  const ended = room.status === "ended";
  const progress = roomProgress(state, roomId);
  const members = membersToday(state, roomId);

  return (
    <Page>
      <NotifyToaster roomId={roomId} />
      <RoomHeader room={room} />

      <div className="space-y-3">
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

        {progress.enabled ? (
          <SharedProgress room={room} progress={progress} memberCount={members.length} />
        ) : (
          <SoloProgress room={room} members={members} />
        )}
        <MissionSummary room={room} />
      </div>

      {!ended && (
        <>
          <SectionTitle>夥伴</SectionTitle>
          <MemberStatusList room={room} members={members} />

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

      <SectionTitle>動態</SectionTitle>
      <ActivityFeed activities={roomActivities(state, roomId, 15)} />
    </Page>
  );
}
