"use client";

import { Coffee, Minimize2, NotebookPen, Pause, Play, SkipForward, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ProgressRing } from "@/components/ui/App";
import { TimerScene } from "@/components/timer/TimerScene";
import { BREAK_RANGE, WORK_RANGE, formatCountdown, usePomodoro } from "@/components/timer/usePomodoro";
import { WheelPicker } from "@/components/timer/WheelPicker";
import { cn } from "@/lib/cn";
import { formatMinutes, formatStopwatch } from "@/lib/format";
import { useNow } from "@/lib/hooks/useNow";
import { sessionElapsedSeconds } from "@/lib/selectors";
import type { CoverKey, TaskSession } from "@/lib/types";
import { RoundButton } from "./TaskCard";

/**
 * 專注模式：全螢幕深 sea 底、依房間封面的計時動畫、大圓環、底部暫停／結束。
 * - 自由計時：有目標時圓環是「今日累積 / 目標」，沒有目標時一圈代表一小時。
 * - 番茄鐘：專注倒數（只算專注時間）→ 自動暫停休息 → 提示繼續下一輪。
 * - 切換兩種方式不會開始／暫停計時，也不會重置番茄鐘進度（見 usePomodoro.setMode）。
 * - 專注／休息長度用橫向轉盤調整。
 */
export function FocusOverlay({
  title,
  cover,
  session,
  recorded,
  target,
  onPauseResume,
  onFinish,
  onNote,
  onClose,
}: {
  title: string;
  cover: CoverKey;
  session: TaskSession;
  recorded: number;
  target: number;
  onPauseResume: () => void;
  onFinish: () => void;
  /** 暫停時「寫備註」 */
  onNote: () => void;
  onClose: () => void;
}) {
  const now = useNow(1000);
  const pomo = usePomodoro(session, now);
  const elapsed = sessionElapsedSeconds(session, now);
  const running = session.status === "running";
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  const withThis = recorded + elapsed / 60;
  const isPomo = pomo.state.mode === "pomo";
  const phase = pomo.state.phase;
  const resting = isPomo && phase !== "work";
  const ratio = isPomo ? pomo.ratio : target > 0 ? withThis / target : (elapsed % 3600) / 3600;

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      // 上面還開著「記一下這段」時，Esc 只關那個
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) onCloseRef.current();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const status = resting ? (phase === "break" ? "休息中" : "休息結束") : running ? (isPomo ? `第 ${pomo.state.round} 輪・專注中` : "前進中") : "暫停";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`專注模式：${title}`}
      className={cn("fixed inset-0 z-50 flex flex-col overflow-y-auto text-white transition-colors duration-500", resting ? "bg-leaf-600" : "bg-sea-700")}
    >
      <div className="mx-auto flex w-full max-w-lg items-center gap-3 px-5 pt-5">
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="離開專注模式"
          title="離開專注模式"
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/15 transition-transform active:scale-95"
        >
          <Minimize2 size={20} />
        </button>
        <p className="min-w-0 flex-1 truncate text-center text-[15px] font-semibold text-white/80">{title}</p>
        <span className="h-12 w-12 shrink-0" aria-hidden />
      </div>

      <div className="mx-auto mt-3 w-full max-w-lg px-5">
        <DarkToggle
          label="計時方式"
          value={pomo.state.mode}
          onChange={pomo.setMode}
          options={[
            { value: "free", label: "自由計時" },
            { value: "pomo", label: "番茄鐘" },
          ]}
        />
      </div>

      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center gap-3 px-5 py-3">
        <TimerScene cover={cover} running={running} height={isPomo ? 96 : 128} />
        <ProgressRing ratio={ratio} size={isPomo ? 212 : 232} stroke={11} tone={resting ? "sun" : "white"} track="rgb(255 255 255 / 0.15)">
          <span className="flex flex-col items-center">
            <span className="flex items-center gap-1.5 text-[13px] font-medium text-white/80">
              {resting ? <Coffee size={13} aria-hidden /> : running ? <span className="h-2 w-2 rounded-full bg-white" aria-hidden /> : <Pause size={13} aria-hidden />}
              {status}
            </span>
            <span className="tabular mt-2 text-[50px] leading-none font-bold tracking-tight" role="timer" aria-live="off">
              {isPomo
                ? phase === "work"
                  ? formatCountdown(pomo.workLeft)
                  : phase === "break"
                    ? formatCountdown(pomo.breakLeft)
                    : "00:00"
                : formatStopwatch(elapsed)}
            </span>
            <span className="tabular mt-3 rounded-full bg-white/15 px-3 py-1 text-[13px] text-white/85">
              {isPomo
                ? `專注 ${formatStopwatch(elapsed)}`
                : target > 0
                  ? `${formatMinutes(withThis)} / ${formatMinutes(target)}`
                  : `今日 ${formatMinutes(withThis)}`}
            </span>
          </span>
        </ProgressRing>

        {isPomo ? (
          <LengthPicker work={pomo.state.work} brk={pomo.state.brk} resting={resting} onWork={pomo.setWork} onBreak={pomo.setBreak} />
        ) : (
          <p className="text-center text-[13px] text-white/70">一步一步，往目標前進</p>
        )}
      </div>

      <div
        className="mx-auto flex w-full max-w-lg flex-col items-center gap-3 px-5 pt-2"
        style={{ paddingBottom: "max(2rem, env(safe-area-inset-bottom))" }}
      >
        {resting ? (
          <>
            <button
              type="button"
              onClick={pomo.nextRound}
              className={cn(
                "inline-flex h-16 w-full max-w-xs items-center justify-center gap-2 rounded-full text-[17px] font-semibold shadow-[var(--shadow-card)] transition-transform active:scale-95",
                phase === "ready" ? "bg-white text-leaf-600" : "bg-white/15 text-white",
              )}
            >
              {phase === "ready" ? <Play size={20} fill="currentColor" aria-hidden /> : <SkipForward size={20} aria-hidden />}
              {phase === "ready" ? `繼續第 ${pomo.state.round + 1} 輪` : "跳過休息，繼續下一輪"}
            </button>
            <div className="flex gap-2">
              <SmallAction icon={NotebookPen} label="寫備註" onClick={onNote} />
              <SmallAction icon={Square} label="結束並記錄" onClick={onFinish} />
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-center gap-8">
              <RoundButton icon={running ? Pause : Play} label={running ? "暫停" : "繼續"} size={72} variant="glass" fillIcon onClick={onPauseResume} />
              <RoundButton icon={Square} label="結束並記錄" size={72} variant="white" fillIcon iconSize={26} onClick={onFinish} />
            </div>
            <div className="h-10">{!running && <SmallAction icon={NotebookPen} label="寫備註" onClick={onNote} />}</div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

function SmallAction({ icon: Icon, label, onClick }: { icon: typeof Play; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white/15 px-4 text-[14px] font-medium text-white transition-transform active:scale-95"
    >
      <Icon size={16} aria-hidden />
      {label}
    </button>
  );
}

function DarkToggle<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div role="radiogroup" aria-label={label} className="mx-auto flex max-w-60 rounded-full bg-white/12 p-1">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-9 flex-1 rounded-full text-[14px] font-medium transition-colors",
              on ? "bg-white text-sea-700" : "text-white/75",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** 專注／休息長度：上面兩顆小切換（顯示目前的值），下面一條橫向轉盤 */
function LengthPicker({
  work,
  brk,
  resting,
  onWork,
  onBreak,
}: {
  work: number;
  brk: number;
  resting: boolean;
  onWork: (v: number) => void;
  onBreak: (v: number) => void;
}) {
  const [which, setWhich] = useState<"work" | "brk">(resting ? "brk" : "work");
  const tabs = [
    { key: "work" as const, label: "專注", value: work },
    { key: "brk" as const, label: "休息", value: brk },
  ];
  return (
    <div className="w-full">
      <div role="tablist" aria-label="調整長度" className="mx-auto mb-1.5 flex w-fit gap-1.5">
        {tabs.map((t) => {
          const on = which === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={on}
              aria-controls="pomo-wheel"
              onClick={() => setWhich(t.key)}
              className={cn(
                "tabular inline-flex h-9 items-center gap-1 rounded-full px-3.5 text-[13px] font-medium transition-colors",
                on ? "bg-white text-sea-700" : "bg-white/10 text-white/75",
              )}
            >
              {t.label}
              <span className="font-bold">{t.value}</span>分
            </button>
          );
        })}
      </div>
      <div id="pomo-wheel" role="tabpanel" aria-label={which === "work" ? "專注幾分鐘" : "休息幾分鐘"}>
        {which === "work" ? (
          <WheelPicker key="work" label="專注幾分鐘" unit="分鐘" min={WORK_RANGE.min} max={WORK_RANGE.max} value={work} onChange={onWork} />
        ) : (
          <WheelPicker key="brk" label="休息幾分鐘" unit="分鐘" min={BREAK_RANGE.min} max={BREAK_RANGE.max} value={brk} onChange={onBreak} />
        )}
      </div>
    </div>
  );
}
