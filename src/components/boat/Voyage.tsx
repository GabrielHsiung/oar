"use client";

import { useId, useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";
import { skyPhase, type SkyPhase } from "@/lib/selectors";

/* ───────── 時段：清晨／白天／夕陽／夜晚 ───────── */

const PHASES: SkyPhase[] = ["dawn", "day", "sunset", "night"];

/** 目前的時段；網址加 ?sky=night 等可以預覽。伺服器端一律先畫白天，避免水合不一致 */
function readPhase(): SkyPhase {
  const q = new URLSearchParams(window.location.search).get("sky");
  return q && (PHASES as string[]).includes(q) ? (q as SkyPhase) : skyPhase();
}
function subscribe(cb: () => void) {
  const id = window.setInterval(cb, 60_000);
  return () => window.clearInterval(id);
}
export function useSkyPhase(): SkyPhase {
  return useSyncExternalStore(subscribe, readPhase, () => "day");
}

const mix = (a: string, b: string, pct: number) => `color-mix(in oklab, var(--color-${a}) ${pct}%, var(--color-${b}))`;
const v = (t: string) => `var(--color-${t})`;

interface Palette {
  sky: [string, string, string];
  water: [string, string];
  wave: string;
  wavesOpacity: number;
  cloud: string;
  cloudOpacity: number;
  route: string;
  dock: string;
}

const PALETTE: Record<SkyPhase, Palette> = {
  dawn: {
    sky: [v("coral-100"), v("sun-100"), v("sea-50")],
    water: [mix("sea-200", "coral-100", 70), v("sea-100")],
    wave: "#fff",
    wavesOpacity: 0.85,
    cloud: "#fff",
    cloudOpacity: 0.85,
    route: v("sea-300"),
    dock: v("sand-300"),
  },
  day: {
    sky: [v("sea-100"), v("sea-50"), v("sea-50")],
    water: [v("sea-200"), v("sea-100")],
    wave: "#fff",
    wavesOpacity: 0.9,
    cloud: "#fff",
    cloudOpacity: 0.95,
    route: v("sea-300"),
    dock: v("sand-300"),
  },
  sunset: {
    sky: [mix("sea-600", "coral-400", 45), v("coral-400"), v("sun-100")],
    water: [mix("sea-500", "coral-400", 60), mix("sea-400", "coral-100", 55)],
    wave: v("sun-100"),
    wavesOpacity: 0.7,
    cloud: v("coral-100"),
    cloudOpacity: 0.7,
    route: v("sun-100"),
    dock: v("sand-200"),
  },
  night: {
    sky: [v("ink-900"), mix("sea-700", "ink-900", 70), v("sea-700")],
    water: [mix("sea-700", "ink-900", 75), mix("sea-700", "ink-900", 45)],
    wave: v("sea-300"),
    wavesOpacity: 0.45,
    cloud: v("sea-600"),
    cloudOpacity: 0.35,
    route: v("sea-400"),
    dock: v("ink-500"),
  },
};

/** 每週換一種雲與鳥的位置（旅程第幾週），一點點變化 */
const LAYOUTS = [
  { clouds: [[80, 32, 1], [190, 22, 0.7]], birds: [[140, 40], [152, 34]] },
  { clouds: [[60, 26, 0.8], [150, 38, 1], [235, 20, 0.6]], birds: [[220, 46]] },
  { clouds: [[120, 24, 1.1], [215, 36, 0.7]], birds: [[60, 44], [72, 38], [84, 46]] },
] as const;

function Cloud({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="0" rx="22" ry="7" />
      <ellipse cx="13" cy="-5" rx="12" ry="7" />
      <ellipse cx="-8" cy="-3" rx="9" ry="5" />
    </g>
  );
}

/** 森林小島上的樹：圓樹與尖樹交錯 */
function Tree({ x, y, s = 1, kind }: { x: number; y: number; s?: number; kind: "round" | "pine" }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-1.2" y="-6" width="2.4" height="7" rx="1" fill="var(--color-sun-700)" />
      {kind === "round" ? (
        <>
          <circle cx="0" cy="-11" r="7" fill="var(--color-leaf-600)" />
          <circle cx="-2.2" cy="-13" r="3.2" fill="var(--color-leaf-500)" />
        </>
      ) : (
        <>
          <path d="M0 -24 L7 -10 H-7 Z" fill="var(--color-leaf-600)" />
          <path d="M0 -19 L8 -5 H-8 Z" fill="var(--color-leaf-500)" />
        </>
      )}
    </g>
  );
}

/**
 * 共同船隻（PRD §8、§16.3）：依時段換天色的海面、遠方的終點、依共同進度移動的小船。
 * 船過 80% 時終點變成森林小島。純 SVG、沒有外部圖檔。position 是 0..1。
 */
export function Voyage({
  position,
  arrived = false,
  className,
  label,
  week = 1,
  sky,
}: {
  position: number;
  arrived?: boolean;
  className?: string;
  /** 給螢幕閱讀器的文字，例如「共同進度 64%」 */
  label?: string;
  /** 旅程第幾週（journeyWeek），換雲的排法 */
  week?: number;
  /** 指定時段；不給就依現在時間 */
  sky?: SkyPhase;
}) {
  const uid = useId().replace(/:/g, "");
  const auto = useSkyPhase();
  const phase = sky ?? auto;
  const pal = PALETTE[phase];
  const layout = LAYOUTS[(Math.max(1, week) - 1) % LAYOUTS.length];

  const p = Math.max(0, Math.min(1, position));
  const startX = 34;
  const endX = 300;
  const boatX = startX + (endX - startX) * p;
  const waterY = 96;
  const forest = p >= 0.8;
  const night = phase === "night";

  return (
    <svg
      viewBox="0 0 360 150"
      role="img"
      aria-label={label ?? `共同進度 ${Math.floor(p * 100)}%`}
      className={cn("block h-auto w-full", className)}
      data-sky={phase}
    >
      <defs>
        <linearGradient id={`sky${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={pal.sky[0]} />
          <stop offset="0.6" stopColor={pal.sky[1]} />
          <stop offset="1" stopColor={pal.sky[2]} />
        </linearGradient>
        <linearGradient id={`sea${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={pal.water[0]} />
          <stop offset="1" stopColor={pal.water[1]} />
        </linearGradient>
        <clipPath id={`clip${uid}`}>
          <rect x="0" y="0" width="360" height="150" rx="20" />
        </clipPath>
        <mask id={`moon${uid}`}>
          <rect x="0" y="0" width="360" height="150" fill="#fff" />
          <circle cx="300" cy="27" r="11" fill="#000" />
        </mask>
      </defs>

      <g clipPath={`url(#clip${uid})`}>
        {/* 天空 */}
        <rect x="0" y="0" width="360" height="150" fill={`url(#sky${uid})`} />

        {/* 太陽／月亮與星星 */}
        {phase === "day" && <circle cx="292" cy="34" r="12" fill="var(--color-sun-100)" stroke="var(--color-sun-400)" strokeOpacity="0.35" strokeWidth="5" />}
        {phase === "dawn" && <circle cx="74" cy={waterY - 2} r="16" fill="var(--color-sun-400)" opacity="0.85" />}
        {phase === "sunset" && (
          <>
            <circle cx="236" cy={waterY - 4} r="26" fill="var(--color-sun-100)" opacity="0.35" />
            <circle cx="236" cy={waterY - 4} r="17" fill="var(--color-sun-400)" />
          </>
        )}
        {night && (
          <>
            <circle cx="292" cy="32" r="13" fill="var(--color-sand-50)" mask={`url(#moon${uid})`} />
            <g fill="#fff">
              {[
                [40, 22, 1.2, 0],
                [78, 44, 0.9, 1.2],
                [118, 18, 1.1, 0.6],
                [160, 50, 0.8, 2],
                [196, 26, 1.3, 1.6],
                [236, 14, 0.9, 0.3],
                [252, 56, 0.8, 2.4],
                [330, 60, 1, 1],
                [20, 62, 0.8, 1.8],
              ].map(([x, y, r, d]) => (
                <circle
                  key={`${x}-${y}`}
                  cx={x}
                  cy={y}
                  r={r}
                  className="motion-safe:animate-[oar-twinkle_3s_ease-in-out_infinite]"
                  style={{ animationDelay: `${d}s` }}
                />
              ))}
            </g>
          </>
        )}

        {/* 雲 */}
        <g fill={pal.cloud} opacity={pal.cloudOpacity}>
          {layout.clouds.map(([x, y, s]) => (
            <Cloud key={`${x}-${y}`} x={x} y={y} s={s} />
          ))}
        </g>
        {/* 鳥（白天、清晨） */}
        {(phase === "day" || phase === "dawn") && (
          <g fill="none" stroke="var(--color-ink-500)" strokeWidth="1.3" strokeLinecap="round" opacity="0.6">
            {layout.birds.map(([x, y]) => (
              <path key={`${x}-${y}`} d={`M${x - 4} ${y - 2} q2 -2 4 0 q2 -2 4 0`} />
            ))}
          </g>
        )}

        {/* 海 */}
        <rect x="0" y={waterY} width="360" height={150 - waterY} fill={`url(#sea${uid})`} />
        {/* 夕陽／月光在水面的倒影 */}
        {phase === "sunset" && (
          <g stroke="var(--color-sun-400)" strokeWidth="2" strokeLinecap="round" opacity="0.6">
            <line x1="222" y1={waterY + 5} x2="250" y2={waterY + 5} />
            <line x1="228" y1={waterY + 10} x2="244" y2={waterY + 10} />
          </g>
        )}
        {night && (
          <g stroke="var(--color-sand-50)" strokeWidth="1.6" strokeLinecap="round" opacity="0.35">
            <line x1="280" y1={waterY + 30} x2="300" y2={waterY + 30} />
            <line x1="285" y1={waterY + 36} x2="296" y2={waterY + 36} />
          </g>
        )}

        {/* 終點：小島＋燈塔；過 80% 變成有樹的森林島 */}
        <g>
          {forest ? (
            <g className="motion-safe:animate-[oar-isle_0.8s_var(--ease-out-soft)_both]">
              <path d={`M${endX + 6} ${waterY + 2} q12 -26 34 -21 q16 4 24 21 Z`} fill="var(--color-leaf-500)" />
              <path d={`M${endX + 6} ${waterY + 2} q28 -9 58 0 Z`} fill="var(--color-sand-200)" />
              <Tree x={endX + 15} y={waterY - 5} s={0.75} kind="pine" />
              <Tree x={endX + 20} y={waterY - 11} s={0.95} kind="round" />
              <Tree x={endX + 44} y={waterY - 11} s={0.95} kind="pine" />
              <Tree x={endX + 54} y={waterY - 2} s={0.75} kind="round" />
            </g>
          ) : (
            <path d={`M${endX + 6} ${waterY + 1} q20 -22 46 0 Z`} fill="var(--color-leaf-300)" />
          )}
          <g transform={forest ? `translate(0 -10)` : undefined}>
            <rect x={endX + 26} y={waterY - 30} width="7" height="22" rx="2" fill="#fff" stroke="var(--color-sea-300)" strokeWidth="1.2" />
            <rect x={endX + 26} y={waterY - 22} width="7" height="4" fill="var(--color-coral-100)" />
            <path d={`M${endX + 24.5} ${waterY - 30} h10 l-5 -6 Z`} fill="var(--color-sea-400)" />
            {(arrived || night || phase === "sunset") && (
              <>
                <circle cx={endX + 29.5} cy={waterY - 37} r="7" fill="var(--color-sun-400)" opacity="0.25" />
                <circle cx={endX + 29.5} cy={waterY - 37} r="3" fill="var(--color-sun-400)" />
              </>
            )}
          </g>
        </g>

        {/* 起點碼頭 */}
        <g stroke={pal.dock} strokeWidth="3" strokeLinecap="round">
          <line x1={startX - 22} y1={waterY - 2} x2={startX - 6} y2={waterY - 2} />
          <line x1={startX - 18} y1={waterY - 2} x2={startX - 18} y2={waterY + 8} />
          <line x1={startX - 10} y1={waterY - 2} x2={startX - 10} y2={waterY + 8} />
        </g>

        {/* 航線：已走過＝綠色實線，未走＝虛線 */}
        <line x1={startX} y1={waterY + 14} x2={endX + 14} y2={waterY + 14} stroke={pal.route} strokeWidth="2" strokeDasharray="3 6" strokeLinecap="round" />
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
        <g fill="none" stroke={pal.wave} strokeWidth="1.6" strokeLinecap="round" opacity={pal.wavesOpacity}>
          <path d="M60 128 q6 -4 12 0 t12 0" />
          <path d="M170 134 q6 -4 12 0 t12 0" />
          <path d="M250 124 q6 -4 12 0 t12 0" />
        </g>

        {/* 船＋船上的人 */}
        <g transform={`translate(${boatX} ${waterY})`}>
          <g className="motion-safe:animate-[bob_3.2s_ease-in-out_infinite]">
            {/* 桅杆與帆 */}
            <line x1="0" y1="-4" x2="0" y2="-40" stroke="var(--color-ink-700)" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M1.5 -38 Q18 -22 15 -8 H1.5 Z" fill="#fff" stroke="var(--color-sea-400)" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M-1.5 -33 Q-11 -24 -9.5 -18 H-1.5 Z" fill="var(--color-sea-200)" />
            <path d="M0 -40 l8 3 l-8 3 Z" fill="var(--color-leaf-500)" />
            {/* 人：坐在船尾，救生衣 */}
            <g transform="translate(-12 0)">
              <rect x="-3.6" y="-10.5" width="7.2" height="6.5" rx="2.6" fill="var(--color-sun-400)" />
              <circle cx="0" cy="-13.4" r="3.1" fill="var(--color-coral-100)" />
              <path d="M-3.1 -13.8 a3.1 3.1 0 0 1 6.2 0 q-3.1 -1.3 -6.2 0 Z" fill="var(--color-ink-700)" />
            </g>
            {/* 船身 */}
            <path d="M-20 -5 H21 Q18 7 8 8 H-10 Q-18 6 -20 -5 Z" fill="var(--color-sea-500)" />
            <path d="M-20 -5 H21" stroke="var(--color-sea-700)" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="-8" cy="1" r="1.6" fill="#fff" />
            <circle cx="0" cy="1" r="1.6" fill="#fff" />
            <circle cx="8" cy="1" r="1.6" fill="#fff" />
          </g>
        </g>
      </g>

      <style>{`@keyframes bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-2px) } }
@keyframes oar-twinkle { 0%,100% { opacity: 1 } 50% { opacity: .35 } }
@keyframes oar-isle { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }`}</style>
    </svg>
  );
}
