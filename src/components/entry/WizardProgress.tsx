import { ProgressBar } from "@/components/ui/ProgressBar";

/** 建房流程頂部：「1 / 5　基本資料」＋細進度條 */
export function WizardProgress({ step, steps }: { step: number; steps: readonly string[] }) {
  return (
    <div className="pb-2">
      <div className="mb-2 flex items-baseline justify-between">
        <p className="text-[15px] font-semibold text-ink-700">{steps[step]}</p>
        <p className="tabular text-[13px] text-ink-500">
          {step + 1} / {steps.length}
        </p>
      </div>
      <ProgressBar ratio={(step + 1) / steps.length} tone="sea" size="sm" label={`第 ${step + 1} 步，共 ${steps.length} 步`} />
    </div>
  );
}
