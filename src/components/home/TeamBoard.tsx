"use client";

import { Check, ChevronRight, Circle, CircleDot, Hand, Moon, Play, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { SafetySheet } from "@/components/safety/SafetySheet";
import { StreakChip } from "@/components/streak/StreakBadge";
import { Pill, ProgressRing, type Tone } from "@/components/ui/App";
import { Avatar } from "@/components/ui/Avatar";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { useNow } from "@/lib/hooks/useNow";
import { getTask, sessionElapsedSeconds, teamToday, type TeamMemberToday } from "@/lib/selectors";
import { dayCounts } from "@/lib/streak-celebrate";
import { NUDGE_PRESETS } from "@/lib/store/nudge-text";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ReactionType, Room } from "@/lib/types";
import { REACTIONS, shortAmount, shortRatio } from "./labels";

const STATUS: Record<TeamMemberToday["status"], { icon: LucideIcon; tone: Tone; text: string }> = {
  active: { icon: Play, tone: "sea", text: "前進中" },
  done: { icon: Check, tone: "leaf", text: "完成" },
  resting: { icon: Moon, tone: "sand", text: "休息" },
  not_started: { icon: Circle, tone: "sand", text: "還沒開始" },
  in_progress: { icon: CircleDot, tone: "sun", text: "進行中" },
};

interface Row {
  t: TeamMemberToday;
  isMe: boolean;
  name: string;
  canNudge: boolean;
  sessionMin: number;
}

/** 一行小字：「2 / 3 項」「計時 12 分」「今天沒排任務」 */
function detail(r: Row): string {
  const { day, status } = r.t;
  if (status === "active") return `計時中 · ${r.sessionMin} 分`;
  if (day.resting) return "今天休息";
  if (day.total === 0) return day.anyActivity ? "今天有紀錄" : "今天沒排任務";
  return `${day.doneCount} / ${day.total} 項`;
}

function StatusChip({ status }: { status: TeamMemberToday["status"] }) {
  const s = STATUS[status];
  return (
    <Pill icon={s.icon} tone={s.tone} className="h-6 shrink-0 px-2 text-[12px]">
      {s.text}
    </Pill>
  );
}

function RingAvatar({ t, size = 52 }: { t: TeamMemberToday; size?: number }) {
  const p = t.member.profile;
  return (
    <ProgressRing ratio={t.percent / 100} size={size} stroke={4} tone={t.status === "active" ? "sea" : "leaf"}>
      <Avatar name={p.displayName} tone={p.avatarTone} photo={p.avatarPhoto} size={size >= 72 ? "lg" : "md"} />
    </ProgressRing>
  );
}

/** 「今天團隊」的摘要：x/y 人完成今天（休息的人另外說） */
export function teamSummary(rows: TeamMemberToday[]): string {
  const done = rows.filter((r) => r.status === "done").length;
  const resting = rows.filter((r) => r.status === "resting").length;
  return `${done}/${rows.length} 人完成今天${resting ? ` · ${resting} 人休息` : ""}`;
}

/**
 * 今天團隊（看板）：每個人今天該做的任務完成幾趴、狀態、🔥 連續天數。
 * 點還沒完成的夥伴 → 敲一下；點完成的夥伴 → 送鼓勵。我自己排第一，其他人依今天進度。
 */
export function TeamBoard({ room }: { room: Room }) {
  const { state } = usePrototype();
  const now = useNow(30_000);
  const [openId, setOpenId] = useState<string | null>(null);
  const team = teamToday(state, room.id);

  const rows: Row[] = team.map((t) => {
    const isMe = t.member.userId === state.currentUserId;
    return {
      t,
      isMe,
      name: isMe ? "我" : t.member.profile.displayName,
      canNudge: !isMe && t.status !== "done" && room.status === "active",
      sessionMin: t.session ? Math.floor(sessionElapsedSeconds(t.session, now) / 60) : 0,
    };
  });
  const open = rows.find((r) => r.t.member.id === openId) ?? null;

  return (
    <>
      <ul className="anim-in divide-y divide-line rounded-3xl bg-white px-3 shadow-[var(--shadow-card)]">
        {rows.map((r) => (
          <li key={r.t.member.id}>
            <button
              type="button"
              onClick={() => setOpenId(r.t.member.id)}
              className="flex w-full items-center gap-3 py-2.5 text-left transition-transform active:scale-[0.98]"
              aria-label={`${r.name}，${STATUS[r.t.status].text}，今天 ${r.t.percent}%，連續 ${r.t.streak} 天${r.canNudge ? "，點一下可以敲他" : ""}`}
            >
              <RingAvatar t={r.t} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-[15px] font-semibold text-ink-900">{r.name}</span>
                  <StatusChip status={r.t.status} />
                </span>
                <span className="mt-1 flex items-center gap-2">
                  <span className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-sand-200" aria-hidden>
                    <span
                      className={cn("block h-full rounded-full transition-[width] duration-500", r.t.status === "active" ? "bg-sea-500" : "bg-leaf-500")}
                      style={{ width: `${r.t.percent}%` }}
                    />
                  </span>
                  <span className="tabular min-w-0 truncate text-[12px] text-ink-500">{detail(r)}</span>
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-0.5">
                <span className={cn("tabular text-[17px] leading-none font-bold", r.t.percent >= 100 ? "text-leaf-600" : "text-ink-900")}>
                  {r.t.percent}%
                </span>
                <StreakChip days={r.t.streak} lit={dayCounts(r.t.day)} />
              </span>
              {r.canNudge ? (
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sun-100 text-sun-700" aria-hidden>
                  <Hand size={18} />
                </span>
              ) : (
                <ChevronRight size={18} className="w-9 shrink-0 text-ink-300" aria-hidden />
              )}
            </button>
          </li>
        ))}
      </ul>
      <MemberSheet room={room} row={open} onClose={() => setOpenId(null)} />
    </>
  );
}

/** 「敲一下」：快選一句話＋大按鈕（同一人 10 分鐘內只能敲一次） */
function NudgePanel({ roomId, userId, name, onSent }: { roomId: string; userId: string; name: string; onSent: () => void }) {
  const { actions } = usePrototype();
  const toast = useToast();
  const [body, setBody] = useState<string>(NUDGE_PRESETS[0]);
  const [error, setError] = useState<string | null>(null);

  const knock = () => {
    const r = actions.nudge(roomId, userId, body);
    if (!r.ok) {
      setError(r.error);
      toast(r.error, "error");
      return;
    }
    toast(`已敲${name}一下`, "success");
    onSent();
  };

  return (
    <div className="mt-5">
      <p className="mb-2 text-[13px] font-semibold text-ink-700">想說的話</p>
      <div role="radiogroup" aria-label="想說的話" className="flex flex-wrap gap-2">
        {NUDGE_PRESETS.map((p) => {
          const on = p === body;
          return (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setBody(p)}
              className={cn(
                "min-h-10 rounded-full px-3.5 py-2 text-[13px] font-medium transition-transform active:scale-95",
                on ? "bg-sun-100 text-sun-700 ring-2 ring-sun-400" : "bg-white text-ink-700 shadow-[var(--shadow-card)]",
              )}
            >
              {p}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={knock}
        className="mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-3xl bg-sun-400 text-[17px] font-bold text-white shadow-[var(--shadow-card)] transition-transform active:scale-[0.98]"
      >
        <Hand size={22} strokeWidth={2.2} aria-hidden />
        敲一下{name}
      </button>
      {error && <p className="mt-2 text-center text-[13px] text-coral-700">{error}</p>}
    </div>
  );
}

/** 點看板上的人：今天的任務清單＋敲一下（還沒完成）／送鼓勵 */
function MemberSheet({ room, row, onClose }: { room: Room; row: Row | null; onClose: () => void }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const [safety, setSafety] = useState(false);
  const t = row?.t;
  const canCheer = !!row && !row.isMe && room.status === "active";
  const timing = t?.session ? getTask(state, t.session.taskId)?.title : undefined;

  const sent = (type: ReactionType) =>
    !!t &&
    state.reactions.some(
      (r) =>
        r.roomId === room.id &&
        r.senderId === state.currentUserId &&
        r.targetUserId === t.member.userId &&
        r.relatedActivityId === null &&
        r.reactionType === type,
    );

  const send = (type: ReactionType) => {
    if (!t) return;
    const was = sent(type);
    const r = actions.sendReaction({ roomId: room.id, targetUserId: t.member.userId, activityId: null, type });
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    if (!was) toast(`已送出鼓勵給${t.member.profile.displayName}`, "success");
  };

  return (
    <Sheet open={!!row} onClose={onClose} title={row ? (row.isMe ? "我的今天" : row.name) : ""}>
      {row && t && (
        <div>
          <div className="flex items-center gap-3">
            <RingAvatar t={t} size={72} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="tabular text-[26px] leading-none font-extrabold text-ink-900">{t.percent}%</span>
                <StatusChip status={t.status} />
              </div>
              <p className="mt-1 truncate text-[13px] text-ink-500">
                {timing ? `正在做：${timing} · ${row.sessionMin} 分` : detail(row)}
              </p>
              <StreakChip days={t.streak} lit={dayCounts(t.day)} className="mt-1" />
            </div>
          </div>

          {t.day.tasks.length > 0 && (
            <ul className="mt-4 divide-y divide-line rounded-3xl bg-white px-4 shadow-[var(--shadow-card)]">
              {t.day.tasks.map((p) => (
                <li key={p.task.id} className="flex items-center gap-2.5 py-2.5">
                  <span
                    className={cn(
                      "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                      p.done ? "bg-leaf-500 text-white" : "border-2 border-sand-300",
                    )}
                    aria-label={p.done ? "完成" : "還沒完成"}
                  >
                    {p.done && <Check size={14} strokeWidth={3} />}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[15px] text-ink-900">{p.task.title}</span>
                  <span className="tabular shrink-0 text-[13px] text-ink-500">
                    {p.checklist
                      ? `${p.checklist.completed}/${p.checklist.total}`
                      : p.target > 0
                        ? shortRatio(p.value, p.target, p.task.unit)
                        : shortAmount(p.value, p.task.unit)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {row.isMe && room.status === "active" && (
            <Link
              href={`/r/${room.id}/tasks`}
              className="mt-4 flex h-12 items-center justify-center gap-1 rounded-3xl bg-sea-500 text-[15px] font-semibold text-white transition-transform active:scale-[0.98]"
            >
              去做今天的任務
              <ChevronRight size={18} aria-hidden />
            </Link>
          )}

          {row.canNudge && <NudgePanel key={t.member.userId} roomId={room.id} userId={t.member.userId} name={row.name} onSent={onClose} />}

          {canCheer && (
            <div role="group" aria-label="送鼓勵" className="mt-5 grid grid-cols-4 gap-2">
              {REACTIONS.map(({ type, label, Icon }) => {
                const on = sent(type);
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => send(type)}
                    aria-pressed={on}
                    aria-label={label}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-3xl py-3 transition-transform active:scale-95",
                      on ? "bg-coral-100 text-coral-700" : "bg-white text-ink-700 shadow-[var(--shadow-card)]",
                    )}
                  >
                    <Icon size={24} strokeWidth={2} className={cn(on && type === "heart" && "fill-current")} />
                    <span className="text-[12px] font-medium">{label.replace("！", "")}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* 個人頁上的檢舉／封鎖：放最下面、小小的，不搶戲 */}
          {!row.isMe && (
            <button
              type="button"
              onClick={() => setSafety(true)}
              className="mx-auto mt-5 block rounded-full px-3 py-1.5 text-[13px] font-medium text-ink-500 active:bg-sand-100"
            >
              檢舉或封鎖{row.name}
            </button>
          )}
          {!row.isMe && (
            <SafetySheet open={safety} onClose={() => setSafety(false)} onDone={onClose} userId={t.member.userId} name={row.name} />
          )}
        </div>
      )}
    </Sheet>
  );
}
