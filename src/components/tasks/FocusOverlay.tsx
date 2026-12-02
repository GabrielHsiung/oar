"use client";

import { Minimize2, Pause, Play, Square } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { ProgressRing } from "@/components/ui/App";
import { formatMinutes, formatStopwatch } from "@/lib/format";
import { RoundButton } from "./TaskCard";

/**
 * 專注模式：全螢幕深 sea 底、超大圓環計時器、底部暫停／結束。
 * 有目標時圓環是「今日累積 / 目標」，沒有目標時一圈代表一小時。
 */
export function FocusOverlay({
  title,
  elapsed,
  running,
  recorded,
  target,
  onPauseResume,
  onFinish,
  onClose,
}: {
  title: string;
  elapsed: number;
  running: boolean;
  recorded: number;
  target: number;
  onPauseResume: () => void;
  onFinish: () => void;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  const withThis = recorded + elapsed / 60;
  const ratio = target > 0 ? withThis / target : (elapsed % 3600) / 3600;

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`專注模式：${title}`}
      className="fixed inset-0 z-50 flex flex-col bg-sea-700 text-white"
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
        <p className="min-w-0 flex-1 truncate text-center text-[15px] font-semibold text-sea-100">{title}</p>
        <span className="h-12 w-12 shrink-0" aria-hidden />
      </div>

      <div className="flex flex-1 items-center justify-center px-5">
        <ProgressRing ratio={ratio} size={280} stroke={12} tone="white" track="rgb(255 255 255 / 0.15)">
          <span className="flex flex-col items-center">
            <span className="flex items-center gap-1.5 text-[13px] font-medium text-sea-100">
              {running ? <span className="h-2 w-2 rounded-full bg-white" aria-hidden /> : <Pause size={13} aria-hidden />}
              {running ? "前進中" : "暫停"}
            </span>
            <span className="tabular mt-2 text-[56px] leading-none font-bold tracking-tight" role="timer" aria-live="off">
              {formatStopwatch(elapsed)}
            </span>
            <span className="tabular mt-3 rounded-full bg-white/15 px-3 py-1 text-[13px] text-sea-100">
              {target > 0 ? `${formatMinutes(withThis)} / ${formatMinutes(target)}` : `今日 ${formatMinutes(withThis)}`}
            </span>
          </span>
        </ProgressRing>
      </div>
      <p className="px-5 text-center text-[13px] text-sea-200">一步一步，往目標前進</p>

      <div
        className="mx-auto flex w-full max-w-lg items-center justify-center gap-8 px-5 pt-4"
        style={{ paddingBottom: "max(2.5rem, env(safe-area-inset-bottom))" }}
      >
        <RoundButton icon={running ? Pause : Play} label={running ? "暫停" : "繼續"} size={72} variant="glass" fillIcon onClick={onPauseResume} />
        <RoundButton icon={Square} label="結束並記錄" size={72} variant="white" fillIcon iconSize={26} onClick={onFinish} />
      </div>
    </div>,
    document.body,
  );
}
