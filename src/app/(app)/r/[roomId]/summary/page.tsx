"use client";

import { HeartHandshake, Plus } from "lucide-react";
import { useParams } from "next/navigation";
import { RoomBanner } from "@/components/art";
import { NotifyToaster } from "@/components/notify/NotifyToaster";
import { journeySummary, pickJournal } from "@/components/summary/compute";
import { CompletedChecklist, Highlights, SharedJournalList } from "@/components/summary/JourneyMoments";
import { MemberResults } from "@/components/summary/MemberResults";
import { MissionRecall } from "@/components/summary/MissionRecall";
import { ShareCard, ShareCardButton } from "@/components/summary/ShareCard";
import { SummaryHero, SummaryOverview } from "@/components/summary/SummaryOverview";
import { AppBar, Card, IconTile, SectionTitle } from "@/components/ui/App";
import { Button } from "@/components/ui/Button";
import { Page, PrototypeBadge } from "@/components/ui/Layout";
import { usePrototype } from "@/lib/store/prototype-store";

/** 旅程成果頁（C-5、PRD §11、Design v2）：不是「任務完成」，是一起回顧 */
export default function SummaryPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const { state } = usePrototype();
  const summary = journeySummary(state, roomId);
  if (!summary) return null;

  const { room, members, completedMilestones, journalCount, sharedJournal, highlights, elapsedDays } = summary;
  const ended = room.status === "ended";
  const me = state.currentUserId;

  return (
    <Page>
      <NotifyToaster roomId={roomId} />
      <AppBar backHref={`/r/${roomId}`} title="旅程成果" large={false} actions={<PrototypeBadge />} />

      <div className="overflow-hidden rounded-3xl shadow-[var(--shadow-card)]">
        <RoomBanner room={room} className="h-44 rounded-none" />
      </div>
      <div className="-mt-10">
        <SummaryHero summary={summary} />
      </div>
      <SummaryOverview summary={summary} />

      <SectionTitle>出發的時候</SectionTitle>
      <MissionRecall room={room} />

      <SectionTitle>夥伴</SectionTitle>
      <MemberResults room={room} members={members} currentUserId={me} elapsedDays={elapsedDays} />

      {completedMilestones.length > 0 && (
        <>
          <SectionTitle>里程碑 · {completedMilestones.length}</SectionTitle>
          <CompletedChecklist items={completedMilestones} profiles={state.profiles} me={me} />
        </>
      )}

      {sharedJournal.length > 0 && (
        <>
          <SectionTitle>心得 · {journalCount}</SectionTitle>
          <SharedJournalList entries={pickJournal(sharedJournal)} profiles={state.profiles} me={me} />
        </>
      )}

      {highlights.length > 0 && (
        <>
          <SectionTitle>重要時刻</SectionTitle>
          <Highlights items={highlights} />
        </>
      )}

      <Card className="mt-6 flex flex-col items-center py-6 text-center">
        <IconTile icon={HeartHandshake} tone="coral" size="lg" />
        <p className="mt-3 text-[18px] font-bold text-ink-900">{ended ? "我們一起完成了這段旅程。" : "我們還在一起前進。"}</p>
        <p className="mt-1 text-[13px] text-ink-500">謝謝每一位同行的夥伴</p>
      </Card>

      <SectionTitle>成果卡</SectionTitle>
      <ShareCard summary={summary} />
      <div className="mt-4 space-y-2.5">
        <ShareCardButton summary={summary} />
        <Button block size="lg" href="/rooms/new">
          <Plus size={20} />
          建立下一段旅程
        </Button>
      </div>
    </Page>
  );
}
