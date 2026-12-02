import { CalendarDays, Check, Compass, Info, PartyPopper, Target, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

const STEP_ICONS: LucideIcon[] = [Info, Compass, CalendarDays, Target, PartyPopper];

/** 建房流程頂部：圖示點列（完成＝綠勾、目前＝海藍實心、未到＝沙色） */
export function WizardProgress({ step, steps }: { step: number; steps: readonly string[] }) {
  return (
    <ol className="flex items-center pt-1 pb-3" aria-label={`第 ${step + 1} 步，共 ${steps.length} 步：${steps[step]}`}>
      {steps.map((name, i) => {
        const Icon = i < step ? Check : (STEP_ICONS[i] ?? Info);
        const state = i < step ? "done" : i === step ? "current" : "todo";
        return (
          <li key={name} className={cn("flex items-center", i > 0 && "flex-1")} aria-current={state === "current" ? "step" : undefined}>
            {i > 0 && <span className={cn("mx-1.5 h-1 flex-1 rounded-full", i <= step ? "bg-leaf-300" : "bg-sand-200")} aria-hidden />}
            <span
              title={name}
              className={cn(
                "inline-flex shrink-0 items-center justify-center rounded-full transition-all",
                state === "current" && "h-11 w-11 bg-sea-500 text-white shadow-[var(--shadow-card)]",
                state === "done" && "h-9 w-9 bg-leaf-500 text-white",
                state === "todo" && "h-9 w-9 bg-sand-200 text-ink-500",
              )}
            >
              <Icon size={state === "current" ? 20 : 17} strokeWidth={state === "done" ? 3 : 2} aria-hidden />
            </span>
          </li>
        );
      })}
    </ol>
  );
}
