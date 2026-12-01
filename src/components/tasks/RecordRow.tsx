import { Tag } from "@/components/ui/Layout";
import { formatClock } from "@/lib/dates";
import type { RecordSource } from "@/lib/types";

const SOURCE_LABEL: Record<RecordSource, string> = { timer: "計時", manual: "手動", input: "輸入" };

/** 一筆今日紀錄：時間、來源、數值、備註；右側可放操作 */
export function RecordRow({
  createdAt,
  source,
  amount,
  note,
  actions,
}: {
  createdAt: string;
  source?: RecordSource;
  amount?: string;
  note?: string;
  actions?: React.ReactNode;
}) {
  return (
    <li className="flex min-h-11 items-center gap-3 py-1.5">
      <span className="tabular w-[4.5rem] shrink-0 text-[13px] text-ink-500">{formatClock(createdAt)}</span>
      <div className="min-w-0 flex-1">
        {(amount || source) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {amount && <span className="tabular text-[15px] text-ink-900">{amount}</span>}
            {source && <Tag tone={source === "manual" ? "sun" : "sand"}>{SOURCE_LABEL[source]}</Tag>}
          </div>
        )}
        {note && (
          <p className={amount || source ? "text-[13px] leading-relaxed break-words text-ink-500" : "text-[15px] leading-relaxed break-words text-ink-900"}>
            {note}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 items-center">{actions}</div>}
    </li>
  );
}
