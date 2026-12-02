"use client";

import { CalendarDays, Hourglass, Rocket, Trophy } from "lucide-react";
import Link from "next/link";
import { RoomBanner } from "@/components/art";
import { Pill, ProgressRing } from "@/components/ui/App";
import { daysLeft, daysUntilStart, journeyDay, journeyLength } from "@/lib/dates";
import { formatPercent } from "@/lib/format";
import { getMyTasks, roomProgress, roomStreak, taskDayProgress } from "@/lib/selectors";
import { todayCounted } from "@/lib/streak-celebrate";
import { StreakChip } from "@/components/streak/StreakBadge";
import type { PrototypeState, Room } from "@/lib/types";
import { GOAL_MODE_ICONS } from "./goal-mode-icons";

/** 今日我的完成率：我的每個任務（共同＋個人）今天完成比例的平均 */
function myTodayRatio(state: PrototypeState, room: Room): number {
  const tasks = getMyTasks(state, room.id);
  if (!tasks.length) return 0;
  const total = tasks.reduce((acc, t) => {
    const p = taskDayProgress(state, t, state.currentUserId);
    return acc + (p.done ? 1 : Math.min(1, p.ratio));
  }, 0);
  return total / tasks.length;
}

/** 倒數膠囊：還沒出發／剩 N 天／第 N 天（不設期限）／已完成 */
function CountdownPill({ room }: { room: Room }) {
  if (room.status === "ended") {
    return (
      <Pill icon={Trophy} tone="leaf" className="tabular">
        已完成・{journeyLength(room.startDate, room.endDate)} 天
      </Pill>
    );
  }
  const wait = daysUntilStart(room.startDate);
  if (wait > 0) {
    return (
      <Pill icon={Rocket} tone="sun" className="tabular">
        {wait} 天後出發
      </Pill>
    );
  }
  const left = daysLeft(room.endDate);
  if (left === null) {
    return (
      <Pill icon={CalendarDays} tone="sea" className="tabular">
        第 {journeyDay(room.startDate, null)} 天
      </Pill>
    );
  }
  return (
    <Pill icon={Hourglass} tone={left <= 3 ? "coral" : "sea"} className="tabular">
      {left <= 1 ? "最後一天" : `剩 ${left} 天`}
    </Pill>
  );
}

/** 我的旅程：一張房間卡（封面縮圖、房名、模式、倒數、進度圓環） */
export function RoomRow({ state, room }: { state: PrototypeState; room: Room }) {
  const ended = room.status === "ended";
  const href = ended ? `/r/${room.id}/summary` : `/r/${room.id}`;
  const progress = roomProgress(state, room.id);
  const shared = progress.enabled;
  const ratio = shared ? progress.ratio : myTodayRatio(state, room);
  const pct = formatPercent(ratio);
  const mode = GOAL_MODE_ICONS[room.goalMode];
  const ModeIcon = mode.icon;

  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-3.5 rounded-3xl bg-white p-3 shadow-[var(--shadow-card)] transition-transform active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-sea-500"
      >
        <span className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl">
          <RoomBanner room={room} className="h-full rounded-none" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[16px] font-bold text-ink-900">{room.name}</p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2">
              <ModeIcon size={16} className="shrink-0 text-ink-300" aria-hidden />
              {!ended && <StreakChip days={roomStreak(state, room.id)} lit={todayCounted(state, room.id)} />}
            </span>
            <CountdownPill room={room} />
          </div>
        </div>
        <ProgressRing
          ratio={ratio}
          size={60}
          stroke={6}
          tone={shared ? "leaf" : "sea"}
          label={shared ? `${room.name} 共同進度 ${pct}` : `${room.name} 今日我的完成率 ${pct}`}
        >
          <span className="flex flex-col items-center leading-none">
            <span className="tabular text-[13px] font-bold text-ink-900">{pct}</span>
            {!shared && <span className="mt-0.5 text-[10px] font-medium text-ink-500">今日</span>}
          </span>
        </ProgressRing>
      </Link>
    </li>
  );
}
