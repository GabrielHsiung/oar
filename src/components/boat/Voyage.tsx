import { cn } from "@/lib/cn";

/**
 * 共同船隻（PRD §8、§16.3）：平靜的海面、遠方的終點、依共同進度移動的小船。
 * 純 SVG、沒有外部圖檔。position 是 0..1。
 */
export function Voyage({
  position,
  arrived = false,
  className,
  label,
}: {
  position: number;
  arrived?: boolean;
  className?: string;
  /** 給螢幕閱讀器的文字，例如「共同進度 64%」 */
  label?: string;
}) {
  const p = Math.max(0, Math.min(1, position));
  const startX = 34;
  const endX = 300;
  const boatX = startX + (endX - startX) * p;
  const waterY = 96;

  return (
    <svg
      viewBox="0 0 360 150"
      role="img"
      aria-label={label ?? `共同進度 ${Math.floor(p * 100)}%`}
      className={cn("block h-auto w-full", className)}
    >
      {/* 天空與海 */}
      <rect x="0" y="0" width="360" height="150" rx="20" fill="var(--color-sea-50)" />
      <path d={`M0 ${waterY} H360 V130 a20 20 0 0 1 -20 20 H20 a20 20 0 0 1 -20 -20 Z`} fill="var(--color-sea-100)" />
      <circle cx="292" cy="34" r="12" fill="var(--color-sun-100)" />
      {/* 雲 */}
      <g fill="#fff" opacity="0.9">
        <ellipse cx="80" cy="32" rx="22" ry="7" />
        <ellipse cx="94" cy="27" rx="12" ry="7" />
        <ellipse cx="190" cy="22" rx="16" ry="5" />
      </g>

      {/* 終點：小島與燈塔 */}
      <g>
        <path d={`M${endX + 6} ${waterY + 1} q20 -22 46 0 Z`} fill="var(--color-leaf-300)" />
        <rect x={endX + 26} y={waterY - 30} width="7" height="22" rx="2" fill="#fff" stroke="var(--color-sea-300)" strokeWidth="1.2" />
        <rect x={endX + 26} y={waterY - 22} width="7" height="4" fill="var(--color-coral-100)" />
        <path d={`M${endX + 24.5} ${waterY - 30} h10 l-5 -6 Z`} fill="var(--color-sea-400)" />
        {arrived && <circle cx={endX + 29.5} cy={waterY - 37} r="3" fill="var(--color-sun-400)" />}
      </g>

      {/* 起點碼頭 */}
      <g stroke="var(--color-sand-300)" strokeWidth="3" strokeLinecap="round">
        <line x1={startX - 22} y1={waterY - 2} x2={startX - 6} y2={waterY - 2} />
        <line x1={startX - 18} y1={waterY - 2} x2={startX - 18} y2={waterY + 8} />
        <line x1={startX - 10} y1={waterY - 2} x2={startX - 10} y2={waterY + 8} />
      </g>

      {/* 航線：已走過＝綠色實線，未走＝虛線 */}
      <line x1={startX} y1={waterY + 14} x2={endX + 14} y2={waterY + 14} stroke="var(--color-sea-200)" strokeWidth="2" strokeDasharray="3 6" strokeLinecap="round" />
      <line x1={startX} y1={waterY + 14} x2={boatX} y2={waterY + 14} stroke="var(--color-leaf-500)" strokeWidth="2.5" strokeLinecap="round" />
      {[0.25, 0.5, 0.75].map((m) => (
        <circle
          key={m}
          cx={startX + (endX - startX) * m}
          cy={waterY + 14}
          r="3"
          fill={p >= m ? "var(--color-leaf-500)" : "#fff"}
          stroke={p >= m ? "var(--color-leaf-500)" : "var(--color-sea-300)"}
          strokeWidth="1.5"
        />
      ))}

      {/* 浪 */}
      <g fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity="0.9">
        <path d="M60 128 q6 -4 12 0 t12 0" />
        <path d="M170 134 q6 -4 12 0 t12 0" />
        <path d="M250 124 q6 -4 12 0 t12 0" />
      </g>

      {/* 船 */}
      <g transform={`translate(${boatX} ${waterY})`}>
        <g className="motion-safe:animate-[bob_3.2s_ease-in-out_infinite]">
          {/* 桅杆與帆 */}
          <line x1="0" y1="-4" x2="0" y2="-40" stroke="var(--color-ink-700)" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M1.5 -38 Q18 -22 15 -8 H1.5 Z" fill="#fff" stroke="var(--color-sea-400)" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M-1.5 -30 Q-12 -18 -10 -8 H-1.5 Z" fill="var(--color-sea-200)" />
          <path d="M0 -40 l8 3 l-8 3 Z" fill="var(--color-leaf-500)" />
          {/* 船身 */}
          <path d="M-20 -5 H21 Q18 7 8 8 H-10 Q-18 6 -20 -5 Z" fill="var(--color-sea-500)" />
          <path d="M-20 -5 H21" stroke="var(--color-sea-700)" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="-8" cy="1" r="1.6" fill="#fff" />
          <circle cx="0" cy="1" r="1.6" fill="#fff" />
          <circle cx="8" cy="1" r="1.6" fill="#fff" />
        </g>
      </g>

      <style>{`@keyframes bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-2px) } }`}</style>
    </svg>
  );
}
