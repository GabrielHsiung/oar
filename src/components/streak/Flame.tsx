import { useId } from "react";
import { cn } from "@/lib/cn";

/**
 * 🔥 連續天數的火焰（SVG）。
 * lit＝今天已經算進去：橘黃漸層＋輕輕搖曳；沒亮＝灰色、靜止。
 * 搖曳用 motion-safe，使用者開「減少動態效果」時不動。
 */
export function Flame({ lit, size = 20, className }: { lit: boolean; size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  const outer = `fo${id}`;
  const inner = `fi${id}`;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={cn("shrink-0 overflow-visible", className)}>
      <defs>
        <linearGradient id={outer} x1="0" y1="0" x2="0" y2="1">
          {lit ? (
            <>
              <stop offset="0" stopColor="var(--color-sun-400)" />
              <stop offset="0.55" stopColor="var(--color-coral-400)" />
              <stop offset="1" stopColor="var(--color-coral-700)" />
            </>
          ) : (
            <>
              <stop offset="0" stopColor="var(--color-sand-300)" />
              <stop offset="1" stopColor="var(--color-ink-300)" />
            </>
          )}
        </linearGradient>
        <linearGradient id={inner} x1="0" y1="0" x2="0" y2="1">
          {lit ? (
            <>
              <stop offset="0" stopColor="var(--color-sun-100)" />
              <stop offset="1" stopColor="var(--color-sun-400)" />
            </>
          ) : (
            <>
              <stop offset="0" stopColor="#fff" />
              <stop offset="1" stopColor="var(--color-sand-200)" />
            </>
          )}
        </linearGradient>
      </defs>
      <g className={cn("oar-flame", lit && "motion-safe:animate-[oar-flicker_1.8s_ease-in-out_infinite]")}>
        <path
          d="M12 1.8c.7 3.3 2.7 5 4.4 6.9 1.8 1.9 3.3 4.1 3.3 6.8 0 4-3.3 6.7-7.7 6.7s-7.7-2.6-7.7-6.5c0-2.4 1.1-4.2 2.6-5.6.3 1.6 1.1 2.8 2.4 3.3-.5-4 1-7.9 2.7-11.6Z"
          fill={`url(#${outer})`}
        />
        <g className={cn("oar-flame", lit && "motion-safe:animate-[oar-flicker_1.2s_ease-in-out_infinite_reverse]")}>
          <path
            d="M12.2 11.4c.4 1.8 1.6 2.8 2.6 3.8.8.9 1.2 1.7 1.2 2.8 0 2-1.7 3.4-3.9 3.4s-3.8-1.3-3.8-3.3c0-1.2.6-2.1 1.5-2.9.2.8.6 1.3 1.2 1.6-.2-2 .3-3.8 1.2-5.4Z"
            fill={`url(#${inner})`}
          />
        </g>
      </g>
      <style>{`.oar-flame{transform-box:fill-box;transform-origin:50% 100%}
@keyframes oar-flicker{0%,100%{transform:scale(1,1) skewX(0)}30%{transform:scale(.97,1.05) skewX(-2deg)}60%{transform:scale(1.02,.97) skewX(2deg)}}`}</style>
    </svg>
  );
}
