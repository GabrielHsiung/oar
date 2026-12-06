"use client";

import { CalendarDays, Hourglass, Rocket, Trophy, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { RoomBanner } from "@/components/art";
import { Pill, ProgressRing } from "@/components/ui/App";
import { cn } from "@/lib/cn";
import { daysLeft, daysUntilStart, journeyDay, journeyLength } from "@/lib/dates";
import { formatPercent } from "@/lib/format";
import { getMyTasks, roomProgress, roomStreak, taskDayProgress } from "@/lib/selectors";
import { todayCounted } from "@/lib/streak-celebrate";
import { StreakChip } from "@/components/streak/StreakBadge";
import type { PrototypeState, Room } from "@/lib/types";
import { GOAL_MODE_ICONS } from "./goal-mode-icons";

/** 今日我的完成率：我的每個任務（共同＋個人）今天完成比例的平均 */
export function myTodayRatio(state: PrototypeState, room: Room): number {
  const tasks = getMyTasks(state, room.id);
  if (!tasks.length) return 0;
  const total = tasks.reduce((acc, t) => {
    const p = taskDayProgress(state, t, state.currentUserId);
    return acc + (p.done ? 1 : Math.min(1, p.ratio));
  }, 0);
  return total / tasks.length;
}

/** 倒數膠囊：還沒出發／剩 N 天／第 N 天（不設期限）／已完成 */
export function CountdownPill({ room }: { room: Room }) {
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

/**
 * 我的旅程：一張房間卡（封面縮圖、房名、模式、倒數、進度圓環）。
 * 整張卡是連結（stretched link）；action 是卡片裡另外可點的小按鈕（例如封存／取消封存），不會觸發連結。
 * dimmed：已封存的房間淡一點，不顯示連續天數與倒數（讓出位置給 action）。
 */
export function RoomRow({
  state,
  room,
  action,
  actionAt = "meta",
  dimmed = false,
}: {
  state: PrototypeState;
  room: Room;
  action?: React.ReactNode;
  /** action 放在房名那一行（title，適合只有圖示的小按鈕）或倒數那一行（meta） */
  actionAt?: "title" | "meta";
  dimmed?: boolean;
}) {
  const ended = room.status === "ended";
  const href = ended ? `/r/${room.id}/summary` : `/r/${room.id}`;
  const progress = roomProgress(state, room.id);
  const shared = progress.enabled;
  const ratio = shared ? progress.ratio : myTodayRatio(state, room);
  const pct = formatPercent(ratio);
  const mode = GOAL_MODE_ICONS[room.goalMode];
  const ModeIcon = mode.icon;
  const dim = dimmed && "opacity-55 grayscale-[0.4]";

  return (
    <li
      className={cn(
        "relative flex items-center gap-3.5 rounded-3xl bg-white p-3 shadow-[var(--shadow-card)] transition-transform has-[a:active]:scale-[0.98] has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-sea-500",
        dimmed && "bg-white/70",
      )}
    >
      <span className={cn("h-20 w-20 shrink-0 overflow-hidden rounded-2xl", dim)}>
        <RoomBanner room={room} className="h-full rounded-none" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <Link
            href={href}
            className={cn(
              "min-w-0 flex-1 truncate text-[16px] font-bold outline-none after:absolute after:inset-0 after:rounded-3xl",
              dimmed ? "text-ink-500" : "text-ink-900",
            )}
          >
            {room.name}
          </Link>
          {action && actionAt === "title" && <span className="relative z-10 -my-1 flex">{action}</span>}
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2">
            <ModeIcon size={16} className="shrink-0 text-ink-300" aria-hidden />
            {!ended && !dimmed && <StreakChip days={roomStreak(state, room.id)} lit={todayCounted(state, room.id)} />}
            {action && actionAt === "meta" && <span className="relative z-10 flex">{action}</span>}
          </span>
          {!dimmed && <CountdownPill room={room} />}
        </div>
      </div>
      <ProgressRing
        ratio={ratio}
        size={60}
        stroke={6}
        tone={shared ? "leaf" : "sea"}
        label={shared ? `${room.name} 共同進度 ${pct}` : `${room.name} 今日我的完成率 ${pct}`}
        className={cn(dim || undefined)}
      >
        <span className="flex flex-col items-center leading-none">
          <span className="tabular text-[13px] font-bold text-ink-900">{pct}</span>
          {!shared && <span className="mt-0.5 text-[10px] font-medium text-ink-500">今日</span>}
        </span>
      </ProgressRing>
    </li>
  );
}

/** RoomRow 裡的小動作按鈕（封存／取消封存）：膠囊、圖示＋短字 */
export function RoomRowAction({
  icon: Icon,
  label,
  onClick,
  tone = "sand",
  ariaLabel,
  iconOnly = false,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  tone?: "sand" | "sea";
  ariaLabel?: string;
  /** 只顯示圖示的圓形按鈕（空間不夠時用） */
  iconOnly?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel ?? label}
      title={ariaLabel ?? label}
      className={cn(
        "press relative inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-full text-[12px] font-semibold focus-visible:outline-2 focus-visible:outline-sea-500",
        iconOnly ? "w-8" : "px-2.5",
        "before:absolute before:-inset-1.5 before:content-['']",
        tone === "sea" ? "bg-sea-100 text-sea-700" : "bg-sand-100 text-ink-500",
      )}
    >
      <Icon size={iconOnly ? 16 : 14} aria-hidden />
      {!iconOnly && label}
    </button>
  );
}

/**
 * 我的旅程（v8）：大張封面卡。上面是封面（右上倒數），下面房名＋連續天數＋小進度圓環。
 * 整張卡是連結（stretched link）。
 */
export function RoomCard({ state, room }: { state: PrototypeState; room: Room }) {
  const ended = room.status === "ended";
  const href = ended ? `/r/${room.id}/summary` : `/r/${room.id}`;
  const progress = roomProgress(state, room.id);
  const shared = progress.enabled;
  const ratio = shared ? progress.ratio : myTodayRatio(state, room);
  const pct = formatPercent(ratio);
  const ModeIcon = GOAL_MODE_ICONS[room.goalMode].icon;

  return (
    <li className="relative overflow-hidden rounded-[1.75rem] bg-white shadow-[var(--shadow-card)] transition-transform has-[a:active]:scale-[0.98] has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-sea-500">
      <div className="relative">
        <RoomBanner room={room} className="h-36 rounded-none" />
        <span className="absolute top-3 right-3 rounded-full bg-white/90 shadow-[var(--shadow-press)] backdrop-blur">
          <CountdownPill room={room} />
        </span>
      </div>
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="min-w-0 flex-1">
          <Link href={href} className="block truncate text-[18px] font-bold text-ink-900 outline-none after:absolute after:inset-0">
            {room.name}
          </Link>
          <span className="mt-1 flex items-center gap-2.5">
            <ModeIcon size={16} className="shrink-0 text-ink-300" aria-hidden />
            {!ended && <StreakChip days={roomStreak(state, room.id)} lit={todayCounted(state, room.id)} />}
          </span>
        </div>
        <ProgressRing
          ratio={ratio}
          size={50}
          stroke={5}
          tone={shared ? "leaf" : "sea"}
          label={shared ? `${room.name} 共同進度 ${pct}` : `${room.name} 今日我的完成率 ${pct}`}
        >
          <span className="tabular text-[12px] font-bold text-ink-900">{pct}</span>
        </ProgressRing>
      </div>
    </li>
  );
}
