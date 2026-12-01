"use client";

import { useParams } from "next/navigation";
import { achievedDays, seriesTask, taskTotals, weekCompare } from "@/components/progress/compute";
import { DailyBars } from "@/components/progress/DailyBars";
import { PersonalRate } from "@/components/progress/PersonalRate";
import { SharedResult } from "@/components/progress/SharedResult";
import { Totals } from "@/components/progress/Totals";
import { TrendLine } from "@/components/progress/TrendLine";
import { Divider, Page, PageHeader, PrototypeBadge, Section } from "@/components/ui/Layout";
import { todayKey } from "@/lib/dates";
import { dailySeries, getRoom, mainTask, memberContribution, roomProgress, streak, taskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";

export default function ProgressPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const { state } = usePrototype();
  const room = getRoom(state, roomId);
  if (!room) return null;

  const me = state.currentUserId;
  const today = todayKey();
  const restDates = state.members.find((m) => m.roomId === roomId && m.userId === me)?.restDates ?? [];

  const main = mainTask(state, roomId);
  const sTask = seriesTask(state, roomId);
  const points = sTask ? dailySeries(state, sTask, me, room, today) : [];
  const contribution = memberContribution(state, roomId, me);

  return (
    <Page>
      <PageHeader title="我的進度" subtitle={room.name} right={<PrototypeBadge />} />

      <Section title="個人完成率" className="pt-2">
        <PersonalRate
          today={main ? taskDayProgress(state, main, me, today) : undefined}
          days={sTask ? achievedDays(points, restDates, today) : null}
          streakDays={streak(points)}
          seriesTitle={sTask && sTask.id !== main?.id ? sTask.title : undefined}
        />
      </Section>

      <Divider />

      <Section title="累積">
        <Totals contribution={contribution} unit={room.goalUnit} totals={taskTotals(state, roomId, me)} />
      </Section>

      {sTask && (
        <>
          <Divider />
          <Section title={`每日紀錄・${sTask.title}`}>
            <DailyBars points={points} restDates={restDates} unit={sTask.unit} />
          </Section>

          <Divider />
          <Section title="歷史趨勢">
            <TrendLine data={weekCompare(points, today)} unit={sTask.unit} />
          </Section>
        </>
      )}

      <Divider />

      <Section title="共同成果">
        <SharedResult roomId={roomId} progress={roomProgress(state, roomId)} contribution={contribution} />
      </Section>
    </Page>
  );
}
