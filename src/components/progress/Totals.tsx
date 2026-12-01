import { formatAmount } from "@/lib/format";
import type { TaskTotal } from "./compute";

/** 累積：對共同進度的貢獻＋每個任務的個人累積 */
export function Totals({ contribution, unit, totals }: { contribution: number; unit: string; totals: TaskTotal[] }) {
  return (
    <dl className="divide-y divide-line">
      <Row label="我對共同進度的貢獻" value={formatAmount(contribution, unit)} strong />
      {totals.map(({ task, value, total, shared }) => (
        <Row
          key={task.id}
          label={task.title}
          value={
            task.trackingType === "checklist"
              ? shared
                ? `我完成 ${value} 項（共 ${total} 項）`
                : `${value} / ${total} 項`
              : formatAmount(value, task.unit)
          }
        />
      ))}
    </dl>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2.5">
      <dt className="text-[15px] text-ink-700">{label}</dt>
      <dd className={strong ? "tabular text-[15px] font-semibold text-ink-900" : "tabular text-[15px] text-ink-900"}>{value}</dd>
    </div>
  );
}
