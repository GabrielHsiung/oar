"use client";

import { ChevronRight, Sailboat } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ActivityFeed } from "@/components/home/ActivityFeed";
import { MemberStatusList } from "@/components/home/MemberStatusList";
import { MissionSummary } from "@/components/home/MissionSummary";
import { QuickStart } from "@/components/home/QuickStart";
import { RoomHeader } from "@/components/home/RoomHeader";
import { SharedProgress } from "@/components/home/SharedProgress";
import { Divider, Page, Section } from "@/components/ui/Layout";
import { getRoom, membersToday, roomActivities, roomProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";

/** 房間首頁（C-1，PRD §12.1）。RoomShell 已處理找不到房間／非成員 */
export default function RoomHomePage() {
  const { roomId } = useParams<{ roomId: string }>();
  const { state } = usePrototype();
  const room = getRoom(state, roomId);
  if (!room) return null;

  const ended = room.status === "ended";
  const progress = roomProgress(state, roomId);

  return (
    <Page>
      <RoomHeader room={room} />

      {ended && (
        <Link
          href={`/r/${roomId}/summary`}
          className="mt-2 flex items-center gap-3 rounded-[var(--radius-card)] bg-leaf-50 px-4 py-3 hover:bg-leaf-100"
        >
          <Sailboat size={22} className="shrink-0 text-leaf-600" />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-medium text-ink-900">這段旅程已經完成</p>
            <p className="text-[13px] text-ink-500">一起回顧大家走過的路</p>
          </div>
          <ChevronRight size={20} className="text-ink-500" />
        </Link>
      )}

      <Section>
        <MissionSummary room={room} />
      </Section>

      <Section title="共同進度" action={
        <Link href={`/r/${roomId}/summary`} className="text-[13px] text-sea-600 hover:underline">
          {ended ? "旅程成果" : "成果預覽"}
        </Link>
      }>
        <SharedProgress room={room} progress={progress} />
      </Section>

      {!ended && (
        <>
          <Divider />
          <Section title="今天的夥伴">
            <MemberStatusList members={membersToday(state, roomId)} />
          </Section>
        </>
      )}

      <Divider />
      <Section title={ended ? "最後的動態" : "今日動態"}>
        <ActivityFeed activities={roomActivities(state, roomId, 15)} />
      </Section>

      {!ended && (
        <>
          <Divider />
          <Section
            title="快速開始"
            action={
              <Link href={`/r/${roomId}/tasks`} className="text-[13px] text-sea-600 hover:underline">
                我的任務
              </Link>
            }
          >
            <QuickStart roomId={roomId} />
          </Section>
        </>
      )}
    </Page>
  );
}
