import { Check } from "lucide-react";

/** 今日完成率的小進度環 */
export function MiniRing({ ratio, label }: { ratio: number; label: string }) {
  const r = 11;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, ratio));
  const done = p >= 1;
  return (
    <span className="relative inline-flex h-7 w-7 shrink-0 items-center justify-center" role="img" aria-label={label} title={label}>
      <svg viewBox="0 0 28 28" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="14" cy="14" r={r} fill="none" stroke="var(--color-sand-200)" strokeWidth="3" />
        {p > 0 && (
          <circle
            cx="14"
            cy="14"
            r={r}
            fill="none"
            stroke="var(--color-leaf-500)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={`${c * p} ${c}`}
          />
        )}
      </svg>
      {done && <Check size={14} strokeWidth={3} className="text-leaf-600" aria-hidden />}
    </span>
  );
}
