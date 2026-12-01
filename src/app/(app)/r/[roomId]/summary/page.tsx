"use client";

import { Plus, Share2 } from "lucide-react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Divider, Page, PageHeader, PrototypeBadge, Section } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";
import { journeySummary, pickJournal } from "@/components/summary/compute";
import { CompletedChecklist, Highlights, SharedJournalList } from "@/components/summary/JourneyMoments";
import { MemberResults } from "@/components/summary/MemberResults";
import { MissionRecall } from "@/components/summary/MissionRecall";
import { ShareCard } from "@/components/summary/ShareCard";
import { SummaryOverview } from "@/components/summary/SummaryOverview";
import { usePrototype } from "@/lib/store/prototype-store";

/** 旅程成果頁（C-5、PRD §11）：不是「任務完成」，是一起回顧 */
export default function SummaryPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const { state } = usePrototype();
  const toast = useToast();
  const summary = journeySummary(state, roomId);
  if (!summary) return null;

  const { room, members, completedMilestones, journalCount, sharedJournal, highlights } = summary;
  const ended = room.status === "ended";
  const me = state.currentUserId;

  return (
    <Page>
      <PageHeader title="旅程成果" backHref={`/r/${roomId}`} right={<PrototypeBadge />} />

      {!ended && (
        <p className="mb-2 rounded-xl bg-sun-100 px-3 py-2 text-[13px] text-ink-700">旅程尚未結束，這是目前的預覽。</p>
      )}

      <Section>
        <SummaryOverview summary={summary} />
      </Section>

      <Divider />
      <Section title="還記得出發的時候嗎">
        <MissionRecall room={room} />
      </Section>

      <Divider />
      <Section title="每個人走過的路">
        <MemberResults room={room} members={members} currentUserId={me} />
      </Section>

      {completedMilestones.length > 0 && (
        <>
          <Divider />
          <Section title={`完成的里程碑・${completedMilestones.length} 項`}>
            <CompletedChecklist items={completedMilestones} profiles={state.profiles} me={me} />
          </Section>
        </>
      )}

      <Divider />
      <Section title={`留下的心得・${journalCount} 篇`}>
        {sharedJournal.length > 0 ? (
          <SharedJournalList entries={pickJournal(sharedJournal)} profiles={state.profiles} me={me} />
        ) : (
          <p className="text-[13px] text-ink-500">這段旅程還沒有房間共享的心得。</p>
        )}
      </Section>

      {highlights.length > 0 && (
        <>
          <Divider />
          <Section title="旅程中的重要時刻">
            <Highlights items={highlights} />
          </Section>
        </>
      )}

      <Divider />
      <Section className="py-8 text-center">
        <p className="text-lg font-semibold text-ink-900">
          {ended ? "我們一起完成了這段旅程。" : "我們還在一起前進。"}
        </p>
        <p className="mt-1 text-[13px] text-ink-500">謝謝每一位同行的夥伴。</p>
      </Section>

      <Section title="成果卡">
        <ShareCard summary={summary} />
        <div className="mt-5 space-y-2">
          <Button block variant="secondary" onClick={() => toast("圖片分享將在 Phase 5 推出，現在可以先截圖這張卡片", "info")}>
            <Share2 size={18} />
            分享成果卡
          </Button>
          <Button block href="/rooms/new">
            <Plus size={18} />
            建立下一段旅程
          </Button>
        </div>
      </Section>
    </Page>
  );
}
