import { cn } from "@/lib/cn";

/**
 * 簡單進度條。ratio 可以超過 1（超額完成會顯示滿格，顏色不變）。
 */
export function ProgressBar({
  ratio,
  tone = "leaf",
  size = "md",
  label,
  className,
}: {
  ratio: number;
  tone?: "leaf" | "sea" | "sand";
  size?: "sm" | "md" | "lg";
  /** 螢幕閱讀器用的說明 */
  label?: string;
  className?: string;
}) {
  const pct = Math.max(0, Math.min(1, ratio)) * 100;
  const fill = { leaf: "bg-leaf-500", sea: "bg-sea-500", sand: "bg-sand-300" }[tone];
  const h = { sm: "h-1.5", md: "h-2", lg: "h-3" }[size];
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(Math.min(ratio, 1) * 100)}
      aria-label={label}
      className={cn("w-full overflow-hidden rounded-full bg-sand-200", h, className)}
    >
      <div className={cn("h-full rounded-full transition-[width] duration-500", fill)} style={{ width: `${pct}%` }} />
    </div>
  );
}
