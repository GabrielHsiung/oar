"use client";

import { useParams } from "next/navigation";
import { achievedDays, seriesTask, taskTotals, weekCompare } from "@/components/progress/compute";
import { DailyBars } from "@/components/progress/DailyBars";
import { SharedResult } from "@/components/progress/SharedResult";
import { StatsGrid } from "@/components/progress/StatsGrid";
import { TodayCard } from "@/components/progress/TodayCard";
import { TrendLine } from "@/components/progress/TrendLine";
import { ReviewCard } from "@/components/review/ReviewCard";
import { AppBar } from "@/components/ui/App";
import { Page, PrototypeBadge } from "@/components/ui/Layout";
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
    <Page className="min-w-0 overflow-x-clip pb-8">
      <AppBar title="進度" subtitle={room.name} actions={<PrototypeBadge />} />

      <div className="space-y-3">
        {main && <TodayCard p={taskDayProgress(state, main, me, today)} />}

        <ReviewCard roomId={roomId} showQuizCount />

        <StatsGrid
          days={sTask ? achievedDays(points, restDates, today) : null}
          streakDays={streak(points)}
          seriesTitle={sTask && sTask.id !== main?.id ? sTask.title : undefined}
          contribution={contribution}
          unit={room.goalUnit}
          totals={taskTotals(state, roomId, me)}
        />

        {sTask && (
          <>
            <DailyBars title={sTask.title} points={points} restDates={restDates} unit={sTask.unit} />
            <TrendLine data={weekCompare(points, today)} unit={sTask.unit} />
          </>
        )}

        <SharedResult roomId={roomId} progress={roomProgress(state, roomId)} contribution={contribution} />
      </div>
    </Page>
  );
}
