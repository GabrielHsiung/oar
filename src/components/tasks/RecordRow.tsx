import { ChevronDown, Hand, Pencil, type LucideIcon } from "lucide-react";
import { Pill } from "@/components/ui/App";
import { Photo } from "@/components/ui/Photo";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/dates";
import type { RecordSource } from "@/lib/types";

/** 「今日紀錄」展開列：圖示＋段數＋總量，點了展開 */
export function RecordsToggle({
  id,
  icon: Icon,
  count,
  total,
  open,
  onToggle,
  onDark = false,
}: {
  id: string;
  icon: LucideIcon;
  count: number;
  total?: string;
  open: boolean;
  onToggle: () => void;
  onDark?: boolean;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={id}
      onClick={onToggle}
      disabled={count === 0}
      className={cn(
        "flex h-12 min-w-0 items-center gap-2 rounded-full px-3 text-[13px] font-medium transition-transform active:scale-[0.97] disabled:cursor-default disabled:active:scale-100",
        onDark ? "bg-white/15 text-white" : "bg-sand-100 text-ink-700",
      )}
    >
      <Icon size={16} aria-hidden className="shrink-0" />
      <span className="tabular truncate">
        {count === 0 ? "0" : count}
        <span className="sr-only">筆紀錄</span>
        {total && <span className={onDark ? "text-sea-100" : "text-ink-500"}>・{total}</span>}
      </span>
      {count > 0 && <ChevronDown size={16} aria-hidden className={cn("shrink-0 transition-transform", open && "rotate-180")} />}
    </button>
  );
}

/** 一筆今日紀錄：圖示、時間、數值、備忘、照片縮圖；手動補登有 Hand Pill；onEdit 顯示編輯鈕 */
export function RecordRow({
  icon: Icon,
  createdAt,
  source,
  amount,
  note,
  photo,
  onEdit,
  actions,
  onDark = false,
}: {
  icon: LucideIcon;
  createdAt: string;
  source?: RecordSource;
  amount?: string;
  note?: string;
  photo?: string | null;
  onEdit?: () => void;
  actions?: React.ReactNode;
  onDark?: boolean;
}) {
  return (
    <li className="flex min-h-12 items-center gap-3 py-1.5">
      <span
        className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-xl", onDark ? "bg-white/15 text-white" : "bg-sand-100 text-ink-500")}
        aria-hidden
      >
        <Icon size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className={cn("tabular text-[13px]", onDark ? "text-sea-100" : "text-ink-500")}>{formatClock(createdAt)}</span>
          {amount && <span className={cn("tabular text-[15px] font-semibold", onDark ? "text-white" : "text-ink-900")}>{amount}</span>}
          {source === "manual" && (
            <Pill icon={Hand} tone="sun" className={cn("px-1.5 py-0.5", onDark && "bg-white/20 text-white")}>
              <span className="sr-only">手動補登</span>
            </Pill>
          )}
        </div>
        {note && <p className={cn("line-clamp-2 text-[13px] break-words", onDark ? "text-sea-100" : "text-ink-700")}>{note}</p>}
      </div>
      {photo && <Photo refValue={photo} className="h-12 w-12 shrink-0 rounded-xl" alt={note || "紀錄照片"} />}
      {(actions || onEdit) && (
        <div className="flex shrink-0 items-center gap-1">
          {actions}
          {onEdit && (
            <button
              type="button"
              aria-label="編輯這筆紀錄"
              title="編輯"
              onClick={onEdit}
              className={cn(
                "inline-flex h-12 w-12 items-center justify-center rounded-full transition-transform active:scale-95",
                onDark ? "text-white" : "text-ink-500",
              )}
            >
              <Pencil size={18} />
            </button>
          )}
        </div>
      )}
    </li>
  );
}
