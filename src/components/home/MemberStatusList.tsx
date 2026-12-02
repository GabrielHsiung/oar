"use client";

import { Check, Circle, Hand, Hourglass, Moon, Pause, Percent, Play, Target, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { Pill, ProgressRing, StatTile, type Tone } from "@/components/ui/App";
import { Avatar } from "@/components/ui/Avatar";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { useNow } from "@/lib/hooks/useNow";
import { formatPercent } from "@/lib/format";
import { getTask, memberGoalRatio, sessionElapsedSeconds, type MemberToday } from "@/lib/selectors";
import { NUDGE_PRESETS } from "@/lib/store/nudge-text";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ReactionType, Room } from "@/lib/types";
import { REACTIONS, shortAmount, shortRatio } from "./labels";

const BADGE: Partial<Record<MemberToday["status"], { Icon: LucideIcon; cls: string; label: string }>> = {
  active: { Icon: Play, cls: "bg-sea-500 text-white", label: "進行中" },
  done: { Icon: Check, cls: "bg-leaf-500 text-white", label: "今日完成" },
  resting: { Icon: Moon, cls: "bg-sand-300 text-ink-700", label: "休息中" },
};

interface View {
  m: MemberToday;
  /** individual 模式：個人目標完成率；其他模式 null */
  goalRatio: number | null;
  isMe: boolean;
  name: string;
  ratio: number;
  sessionMin: number;
  paused: boolean;
}

/** 今日完成率：進行中的計時也算進去（同一個任務才算） */
export function dayRatio({ main, session }: MemberToday, now: Date): number {
  let ratio = main?.ratio ?? 0;
  if (main && session && session.taskId === main.task.id && main.target > 0) {
    ratio = (main.value + sessionElapsedSeconds(session, now) / 60) / main.target;
  }
  if (main?.done) ratio = Math.max(ratio, 1);
  return ratio;
}

/** 頭像＋外圈今日進度＋右下狀態徽章 */
export function RingAvatar({ v, size = 68 }: { v: Pick<View, "m" | "ratio" | "paused">; size?: number }) {
  const { status, member } = v.m;
  const badge = BADGE[status] ?? (v.paused ? { Icon: Pause, cls: "bg-sun-400 text-white", label: "暫停中" } : undefined);
  return (
    <span className="relative inline-flex">
      <ProgressRing ratio={v.ratio} size={size} stroke={4} tone={status === "active" ? "sea" : "leaf"}>
        <Avatar name={member.profile.displayName} tone={member.profile.avatarTone} photo={member.profile.avatarPhoto} size="lg" />
      </ProgressRing>
      {badge && (
        <span
          className={cn(
            "absolute right-0 bottom-0 inline-flex h-6 w-6 items-center justify-center rounded-full ring-[3px] ring-white",
            badge.cls,
          )}
          aria-hidden
        >
          <badge.Icon size={12} strokeWidth={3} fill={badge.Icon === Play ? "currentColor" : "none"} />
        </span>
      )}
    </span>
  );
}

function statusPill(v: View, taskTitle?: string): { icon: LucideIcon; tone: Tone; text: string } {
  switch (v.m.status) {
    case "active":
      return { icon: Play, tone: "sea", text: `${taskTitle ?? "進行中"} · ${v.sessionMin} 分` };
    case "done":
      return { icon: Check, tone: "leaf", text: "今日完成" };
    case "in_progress":
      return v.paused
        ? { icon: Pause, tone: "sun", text: `暫停中 · ${v.sessionMin} 分` }
        : { icon: Circle, tone: "sun", text: "做了一些" };
    case "resting":
      return { icon: Moon, tone: "sand", text: "休息中" };
    default:
      return { icon: Circle, tone: "sand", text: "尚未開始" };
  }
}

/** 「敲一下」：快選一句話＋大按鈕（同一人 10 分鐘內只能敲一次） */
function NudgePanel({ roomId, userId, name }: { roomId: string; userId: string; name: string }) {
  const { actions } = usePrototype();
  const toast = useToast();
  const [body, setBody] = useState<string>(NUDGE_PRESETS[0]);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const knock = () => {
    const r = actions.nudge(roomId, userId, body);
    if (!r.ok) {
      setError(r.error);
      toast(r.error, "error");
      return;
    }
    setError(null);
    setSent(true);
    toast(`已敲${name}`, "success");
  };

  return (
    <div className="mt-5">
      <div role="radiogroup" aria-label="想說的話" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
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
                "h-10 shrink-0 rounded-full px-3.5 text-[13px] font-medium transition-transform active:scale-95",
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
        disabled={sent}
        className="mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-3xl bg-sun-400 text-[17px] font-bold text-white shadow-[var(--shadow-card)] transition-transform active:scale-[0.98] disabled:opacity-60"
      >
        <Hand size={24} strokeWidth={2.2} aria-hidden />
        {sent ? "已敲過了" : `敲一下${name}`}
      </button>
      {error && <p className="mt-2 text-center text-[13px] text-coral-700">{error}</p>}
    </div>
  );
}

/** 點頭像打開：今日狀態、累積貢獻、敲一下、送鼓勵 */
function MemberSheet({ room, v, onClose }: { room: Room; v: View | null; onClose: () => void }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const m = v?.m;
  const taskTitle = m?.session ? getTask(state, m.session.taskId)?.title : undefined;
  const canCheer = !!v && !v.isMe && room.status === "active";

  const sent = (type: ReactionType) =>
    !!m &&
    state.reactions.some(
      (r) =>
        r.roomId === room.id &&
        r.senderId === state.currentUserId &&
        r.targetUserId === m.member.userId &&
        r.relatedActivityId === null &&
        r.reactionType === type,
    );

  const send = (type: ReactionType) => {
    if (!m) return;
    const was = sent(type);
    const r = actions.sendReaction({ roomId: room.id, targetUserId: m.member.userId, activityId: null, type });
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    if (!was) toast(`已送出鼓勵給${m.member.profile.displayName}`, "success");
  };

  const pill = v ? statusPill(v, taskTitle) : null;
  const main = m?.main;
  const today =
    main && main.target > 0 ? shortRatio(main.value, main.target, main.task.unit) : main ? shortAmount(main.value, main.task.unit) : "—";

  return (
    <Sheet open={!!v} onClose={onClose} title={v?.name ?? ""}>
      {v && m && pill && (
        <div>
          <div className="flex flex-col items-center">
            <RingAvatar v={v} size={88} />
            <Pill icon={pill.icon} tone={pill.tone} className="mt-3 max-w-full">
              <span className="truncate">{pill.text}</span>
            </Pill>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <StatTile icon={Target} tone="leaf" value={today} label={main ? `今日・${main.task.title}` : "今日"} />
            {v.goalRatio !== null ? (
              <StatTile icon={Percent} tone="sea" value={formatPercent(v.goalRatio)} label="個人目標完成率" />
            ) : (
              <StatTile icon={Hourglass} tone="sea" value={shortAmount(m.contributed, room.goalUnit)} label="累積貢獻" />
            )}
          </div>

          {canCheer && <NudgePanel key={m.member.userId} roomId={room.id} userId={m.member.userId} name={v.name} />}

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
                    <Icon size={26} strokeWidth={2} className={cn(on && type === "heart" && "fill-current")} />
                    <span className="text-[12px] font-medium">{label.replace("！", "")}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}

/** 「夥伴」：可橫向捲動的大頭像列（C-1、PRD §9.1）。照加入順序，不排名 */
export function MemberStatusList({ room, members }: { room: Room; members: MemberToday[] }) {
  const { state } = usePrototype();
  const individual = room.goalMode === "individual";
  const now = useNow(15_000);
  const [openId, setOpenId] = useState<string | null>(null);

  const views: View[] = members.map((m) => {
    const isMe = m.member.userId === state.currentUserId;
    return {
      m,
      goalRatio: individual ? memberGoalRatio(state, room.id, m.member.userId) : null,
      isMe,
      name: isMe ? "我" : m.member.profile.displayName,
      ratio: dayRatio(m, now),
      sessionMin: m.session ? Math.floor(sessionElapsedSeconds(m.session, now) / 60) : 0,
      paused: m.session?.status === "paused",
    };
  });
  const open = views.find((v) => v.m.member.id === openId) ?? null;

  return (
    <>
      <ul className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pt-1 pb-2 [scrollbar-width:none]">
        {views.map((v) => (
          <li key={v.m.member.id} className="snap-start">
            <button
              type="button"
              onClick={() => setOpenId(v.m.member.id)}
              className="flex w-[76px] flex-col items-center transition-transform active:scale-95"
              aria-label={`${v.name}，${statusPill(v).text}`}
            >
              <RingAvatar v={v} />
              <span className="mt-1.5 w-full truncate text-center text-[13px] font-semibold text-ink-900">{v.name}</span>
              <span
                className={cn(
                  "tabular h-4 text-[12px] leading-4 font-medium",
                  v.m.status === "active" ? "text-sea-600" : v.goalRatio !== null ? "text-leaf-600" : "text-transparent",
                )}
              >
                {v.m.status === "active" ? `${v.sessionMin} 分` : v.goalRatio !== null ? `目標 ${formatPercent(v.goalRatio)}` : "·"}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <MemberSheet room={room} v={open} onClose={() => setOpenId(null)} />
    </>
  );
}
