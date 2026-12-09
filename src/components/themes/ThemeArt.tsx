"use client";

import { useId, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { ThemeId } from "./themes";
import "./themes.css";

/**
 * 特別主題的橫幅插畫（純 SVG）。viewBox 360×160，slice 填滿；重點集中在中間（x 110–250），
 * 拍立得方塊（直式）裁切後也完整。animated：開啟輕微動態（橫幅用；縮圖不動）。
 */
export function ThemeArt({ theme, animated = false, className }: { theme: ThemeId; animated?: boolean; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const Scene = SCENES[theme];
  return (
    <svg
      viewBox="0 0 360 160"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
      data-theme-art={theme}
      className={cn("block overflow-hidden", animated && "th-anim", className)}
    >
      <Scene id={(k: string) => `${uid}-${k}`} />
    </svg>
  );
}

type SceneProps = { id: (k: string) => string };

const SCENES: Record<ThemeId, (p: SceneProps) => ReactNode> = {
  aurora: Aurora,
  sakura: Sakura,
  starry: Starry,
  ocean: Ocean,
  sunset: Sunset,
};

/** 固定的假亂數（每次畫面都一樣，不會 hydration 不一致） */
function rand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function starField(seed: number, n: number, maxY: number) {
  const r = rand(seed);
  return Array.from({ length: n }, () => ({ x: r() * 360, y: r() * maxY, s: 0.4 + r() * 0.9, d: r() * 4, o: 0.35 + r() * 0.6 }));
}

const d = (sec: number, dur?: number) => ({ "--d": `${sec}s`, ...(dur ? { "--t": `${dur}s` } : {}) }) as CSSProperties;

/* ───────── 極光：夜空、流動的綠紫光帶、雪山、松林 ───────── */
const AURORA_STARS = starField(7, 46, 90);

function Aurora({ id }: SceneProps) {
  return (
    <>
      <defs>
        <linearGradient id={id("sky")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#06142b" />
          <stop offset="0.55" stopColor="#0d2c4c" />
          <stop offset="1" stopColor="#1b5470" />
        </linearGradient>
        <linearGradient id={id("a1")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7cf7c9" stopOpacity="0" />
          <stop offset="0.45" stopColor="#5ff0bd" stopOpacity="0.85" />
          <stop offset="1" stopColor="#2fd6a8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id("a2")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b49bff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#9d8bff" stopOpacity="0.6" />
          <stop offset="1" stopColor="#5ff0bd" stopOpacity="0" />
        </linearGradient>
        <filter id={id("blur")} x="-20%" y="-40%" width="140%" height="180%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <linearGradient id={id("snow")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e9fbff" />
          <stop offset="1" stopColor="#9cc6d6" />
        </linearGradient>
      </defs>
      <rect width="360" height="160" fill={`url(#${id("sky")})`} />
      {AURORA_STARS.map((s, i) => (
        <circle key={i} className="th-twinkle" style={d(s.d)} cx={s.x} cy={s.y} r={s.s} fill="#fff" opacity={s.o} />
      ))}
      <g filter={`url(#${id("blur")})`}>
        <path className="th-aurora-a" d="M-30 70 C40 20 90 78 160 40 C220 8 270 60 390 22 L390 58 C280 92 220 46 160 80 C90 116 40 60 -30 104 Z" fill={`url(#${id("a1")})`} />
        <path className="th-aurora-b" d="M-20 40 C60 6 110 52 180 22 C240 -2 300 30 380 8 L380 32 C300 56 240 24 180 52 C110 82 60 34 -20 66 Z" fill={`url(#${id("a2")})`} />
        <path className="th-aurora-a" style={d(-4)} d="M60 92 C120 60 170 96 230 70 C280 50 320 74 380 60 L380 80 C320 96 280 74 230 92 C170 116 120 84 60 110 Z" fill={`url(#${id("a1")})`} opacity="0.55" />
      </g>
      {/* 雪山 */}
      <path d="M-10 132 L70 74 L112 104 L168 58 L230 108 L276 80 L370 132 Z" fill="#123a55" />
      <path d="M168 58 L186 72 L178 72 L170 80 L162 71 L152 72 Z" fill={`url(#${id("snow")})`} opacity="0.9" />
      <path d="M70 74 L84 84 L76 84 L70 90 L64 84 L58 85 Z" fill={`url(#${id("snow")})`} opacity="0.75" />
      <path d="M276 80 L292 91 L284 91 L277 97 L270 91 L262 92 Z" fill={`url(#${id("snow")})`} opacity="0.75" />
      <path d="M-10 140 Q90 112 180 126 T370 120 V160 H-10 Z" fill="#0b2a40" />
      {/* 湖面倒影 */}
      <path d="M100 140 Q180 132 260 140 Q180 146 100 140 Z" fill="#5ff0bd" opacity="0.18" />
      {/* 松林 */}
      <g fill="#061a2a">
        {[8, 26, 44, 300, 318, 338, 354].map((x, i) => (
          <path key={x} d={`M${x} ${160} L${x - 9} 160 L${x} ${118 - (i % 3) * 8} L${x + 9} 160 Z`} />
        ))}
        <path d="M-10 160 H370 V152 Q180 146 -10 152 Z" />
      </g>
    </>
  );
}

/* ───────── 櫻花：粉色天空、遠山、枝頭的花、飄落的花瓣 ───────── */
const PETALS = (() => {
  const r = rand(23);
  return Array.from({ length: 14 }, () => ({ x: 20 + r() * 330, y: 6 + r() * 120, s: 0.7 + r() * 0.6, d: -r() * 9, t: 7 + r() * 5, rot: r() * 360 }));
})();

function Blossom({ x, y, s = 1, tone = 0 }: { x: number; y: number; s?: number; tone?: number }) {
  const fill = ["#ffc1d2", "#ffa9c1", "#ffd6e2"][tone % 3];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="0" cy="-5" rx="3.6" ry="5.2" fill={fill} transform={`rotate(${a})`} />
      ))}
      <circle r="2" fill="#fff3b8" />
      <circle r="0.9" fill="#e0517c" opacity="0.7" />
    </g>
  );
}

function Sakura({ id }: SceneProps) {
  return (
    <>
      <defs>
        <linearGradient id={id("sky")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe9ef" />
          <stop offset="0.6" stopColor="#ffdbe6" />
          <stop offset="1" stopColor="#fbcadb" />
        </linearGradient>
        <radialGradient id={id("sun")} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="360" height="160" fill={`url(#${id("sky")})`} />
      <circle cx="196" cy="64" r="46" fill={`url(#${id("sun")})`} />
      <circle cx="196" cy="64" r="15" fill="#fff8f9" />
      {/* 遠山與河岸 */}
      <path d="M-10 118 Q60 84 130 106 Q190 80 260 102 Q320 86 370 104 V160 H-10 Z" fill="#f4bfd1" />
      <path d="M-10 128 Q80 108 170 124 Q260 108 370 122 V160 H-10 Z" fill="#eaa6c0" />
      <path d="M-10 142 Q120 130 220 140 T370 138 V160 H-10 Z" fill="#dc8dac" />
      <path d="M90 148 Q180 140 280 148" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity="0.5" fill="none" />
      {/* 左上枝條 */}
      <g className="th-sway-branch" style={{ transformOrigin: "0 0" }}>
        <path d="M-10 6 C30 18 60 22 98 46 M40 18 C52 6 66 2 80 4 M70 32 C80 40 84 52 82 62" stroke="#6e3b4e" strokeWidth="3.4" strokeLinecap="round" fill="none" />
        <Blossom x={98} y={46} s={1.1} />
        <Blossom x={82} y={62} s={0.9} tone={1} />
        <Blossom x={80} y={4} s={0.95} tone={2} />
        <Blossom x={58} y={24} s={0.8} tone={1} />
        <Blossom x={30} y={12} s={1} />
        <Blossom x={112} y={38} s={0.7} tone={2} />
        <Blossom x={70} y={46} s={0.75} />
      </g>
      {/* 右上枝條 */}
      <g className="th-sway-branch" style={{ transformOrigin: "360px 0", ...d(-2.5) }}>
        <path d="M370 14 C330 20 300 34 270 30 M318 24 C312 38 300 46 288 50" stroke="#6e3b4e" strokeWidth="3" strokeLinecap="round" fill="none" />
        <Blossom x={270} y={30} s={1} tone={1} />
        <Blossom x={288} y={50} s={0.85} />
        <Blossom x={302} y={22} s={0.8} tone={2} />
        <Blossom x={334} y={16} s={1.05} />
        <Blossom x={252} y={36} s={0.65} tone={2} />
      </g>
      {/* 中間垂下來的小枝（直式縮圖也看得到花） */}
      <g className="th-sway-branch" style={{ transformOrigin: "170px 0", ...d(-1.2) }}>
        <path d="M150 -6 C160 8 176 16 206 26 M176 16 C182 8 190 4 198 6" stroke="#6e3b4e" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        <Blossom x={206} y={26} s={0.95} />
        <Blossom x={184} y={21} s={0.75} tone={2} />
        <Blossom x={198} y={6} s={0.85} tone={1} />
        <Blossom x={160} y={8} s={0.8} />
        <Blossom x={222} y={30} s={0.6} tone={1} />
      </g>
      {/* 飄落的花瓣 */}
      {PETALS.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y})`}>
          <ellipse className="th-petal" style={d(p.d, p.t)} rx={2.6 * p.s} ry={4 * p.s} fill={i % 2 ? "#ffb3c8" : "#ff9bb6"} transform={`rotate(${p.rot})`} />
        </g>
      ))}
    </>
  );
}

/* ───────── 星空：銀河、月亮、流星、山丘上亮著的小帳篷 ───────── */
const SKY_STARS = starField(41, 70, 118);
const MILKY = (() => {
  const r = rand(97);
  return Array.from({ length: 60 }, () => {
    const t = r();
    return { x: t * 380 - 10, y: 110 - t * 96 + (r() - 0.5) * 26, s: 0.3 + r() * 0.5 };
  });
})();

function Sparkle4({ x, y, s, delay }: { x: number; y: number; s: number; delay: number }) {
  return (
    <path
      className="th-twinkle"
      style={d(delay)}
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 -6 C0.8 -1 1 -0.8 6 0 C1 0.8 0.8 1 0 6 C-0.8 1 -1 0.8 -6 0 C-1 -0.8 -0.8 -1 0 -6 Z"
      fill="#fff"
    />
  );
}

function Starry({ id }: SceneProps) {
  return (
    <>
      <defs>
        <linearGradient id={id("sky")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b0f2c" />
          <stop offset="0.55" stopColor="#1e2460" />
          <stop offset="1" stopColor="#3b3f8c" />
        </linearGradient>
        <linearGradient id={id("milky")} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#c9c4ff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#d9d4ff" stopOpacity="0.32" />
          <stop offset="1" stopColor="#ffd6f2" stopOpacity="0" />
        </linearGradient>
        <filter id={id("blur")} x="-10%" y="-50%" width="120%" height="200%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
        <radialGradient id={id("moon")} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff6cf" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff6cf" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("shoot")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.95" />
        </linearGradient>
        <radialGradient id={id("tent")} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffd56a" stopOpacity="0.7" />
          <stop offset="1" stopColor="#ffd56a" stopOpacity="0" />
        </radialGradient>
        <mask id={id("crescent")}>
          <rect width="360" height="160" fill="#fff" />
          <circle cx="232" cy="34" r="13" fill="#000" />
        </mask>
      </defs>
      <rect width="360" height="160" fill={`url(#${id("sky")})`} />
      <path d="M-20 130 Q160 70 380 0 L380 40 Q170 110 -20 160 Z" fill={`url(#${id("milky")})`} filter={`url(#${id("blur")})`} />
      {MILKY.map((s, i) => (
        <circle key={`m${i}`} cx={s.x} cy={s.y} r={s.s} fill="#fff" opacity="0.55" />
      ))}
      {SKY_STARS.map((s, i) => (
        <circle key={i} className="th-twinkle" style={d(s.d)} cx={s.x} cy={s.y} r={s.s} fill="#fff" opacity={s.o} />
      ))}
      <Sparkle4 x={140} y={30} s={0.9} delay={0.4} />
      <Sparkle4 x={84} y={58} s={0.6} delay={2.1} />
      <Sparkle4 x={292} y={64} s={0.7} delay={1.3} />
      {/* 月亮 */}
      <circle cx="224" cy="40" r="34" fill={`url(#${id("moon")})`} />
      <circle cx="224" cy="40" r="14" fill="#fff4c9" mask={`url(#${id("crescent")})`} />
      {/* 流星 */}
      <g className="th-shoot">
        <path d="M60 20 L120 44" stroke={`url(#${id("shoot")})`} strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="120" cy="44" r="1.6" fill="#fff" />
      </g>
      {/* 山丘與帳篷 */}
      <path d="M-10 128 Q70 98 150 118 Q230 92 300 112 Q340 104 370 112 V160 H-10 Z" fill="#232766" />
      <path d="M-10 142 Q100 120 200 136 T370 132 V160 H-10 Z" fill="#141842" />
      <circle cx="178" cy="132" r="22" fill={`url(#${id("tent")})`} className="th-glow" />
      <path d="M166 138 L178 118 L190 138 Z" fill="#2c2f74" />
      <path d="M174 138 L178 128 L182 138 Z" fill="#ffd56a" />
      <path d="M178 118 L178 114" stroke="#8b8ee0" strokeWidth="1.2" strokeLinecap="round" />
      {/* 剪影小樹 */}
      <g fill="#0d1033">
        <path d="M40 160 L32 160 L40 120 L48 160 Z" />
        <path d="M54 160 L48 160 L54 132 L60 160 Z" />
        <path d="M312 160 L304 160 L312 116 L320 160 Z" />
        <path d="M328 160 L322 160 L328 130 L334 160 Z" />
      </g>
    </>
  );
}

/* ───────── 深海：從水面灑下來的光、冒泡、搖曳的海草、遠方的鯨魚 ───────── */
const BUBBLES = (() => {
  const r = rand(5);
  return Array.from({ length: 16 }, () => ({ x: 20 + r() * 320, y: 120 + r() * 40, s: 0.8 + r() * 2.2, d: -r() * 8, t: 6 + r() * 5 }));
})();

function Kelp({ x, h, tone, delay }: { x: number; h: number; tone: string; delay: number }) {
  return (
    <path
      className="th-kelp"
      style={{ transformOrigin: `${x}px 160px`, ...d(delay) }}
      d={`M${x} 162 C${x - 8} ${162 - h * 0.3} ${x + 8} ${162 - h * 0.6} ${x} ${162 - h} C${x + 4} ${162 - h * 0.6} ${x - 2} ${162 - h * 0.3} ${x + 5} 162 Z`}
      fill={tone}
    />
  );
}

function Ocean({ id }: SceneProps) {
  return (
    <>
      <defs>
        <linearGradient id={id("sea")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#36b9d3" />
          <stop offset="0.45" stopColor="#0f7795" />
          <stop offset="1" stopColor="#063049" />
        </linearGradient>
        <linearGradient id={id("ray")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <filter id={id("soft")}>
          <feGaussianBlur stdDeviation="2.5" />
        </filter>
      </defs>
      <rect width="360" height="160" fill={`url(#${id("sea")})`} />
      {/* 水面波光 */}
      <path d="M0 6 Q30 2 60 6 T120 6 T180 6 T240 6 T300 6 T360 6" stroke="#bff3ff" strokeWidth="1.4" fill="none" opacity="0.5" />
      {/* 光束 */}
      <g filter={`url(#${id("soft")})`}>
        <path className="th-ray" style={d(0)} d="M120 0 L150 0 L196 150 L142 150 Z" fill={`url(#${id("ray")})`} />
        <path className="th-ray" style={d(-2.2)} d="M178 0 L196 0 L252 140 L214 140 Z" fill={`url(#${id("ray")})`} />
        <path className="th-ray" style={d(-4.1)} d="M60 0 L80 0 L110 130 L80 130 Z" fill={`url(#${id("ray")})`} />
        <path className="th-ray" style={d(-1.4)} d="M250 0 L262 0 L320 120 L296 120 Z" fill={`url(#${id("ray")})`} />
      </g>
      {/* 遠方的鯨魚 */}
      <g className="th-whale" opacity="0.5">
        <path d="M150 74 C164 60 200 58 222 68 C232 72 238 74 246 70 L258 62 L254 76 L260 88 L246 80 C236 84 226 88 212 88 C186 90 160 86 150 74 Z" fill="#0a4763" />
        <path d="M184 86 C188 94 196 96 202 94" stroke="#0a4763" strokeWidth="3" strokeLinecap="round" fill="none" />
        <circle cx="166" cy="72" r="1.4" fill="#cdf3ff" opacity="0.8" />
      </g>
      {/* 小魚群 */}
      <g fill="#bff3ff" opacity="0.75" className="th-fish">
        {[
          [96, 48],
          [106, 44],
          [104, 54],
          [116, 50],
          [114, 40],
        ].map(([x, y], i) => (
          <path key={i} d={`M${x} ${y} q4 -3 8 0 q-4 3 -8 0 Z M${x} ${y} l-3 -2 v4 Z`} />
        ))}
      </g>
      {/* 海底 */}
      <path d="M-10 146 Q60 134 120 144 T240 140 T370 144 V160 H-10 Z" fill="#0b3b54" />
      <Kelp x={34} h={70} tone="#0d5a5e" delay={0} />
      <Kelp x={48} h={46} tone="#127166" delay={-1.6} />
      <Kelp x={312} h={64} tone="#0d5a5e" delay={-0.8} />
      <Kelp x={326} h={84} tone="#127166" delay={-2.4} />
      <Kelp x={340} h={40} tone="#0d5a5e" delay={-3.1} />
      <g fill="#f08a8a" opacity="0.8">
        <circle cx="70" cy="146" r="5" />
        <circle cx="78" cy="148" r="3.6" />
        <circle cx="282" cy="146" r="4.2" />
      </g>
      {/* 泡泡 */}
      {BUBBLES.map((b, i) => (
        <circle key={i} className="th-bubble" style={d(b.d, b.t)} cx={b.x} cy={b.y} r={b.s} fill="#dff8ff" fillOpacity="0.15" stroke="#dff8ff" strokeOpacity="0.7" strokeWidth="0.8" />
      ))}
    </>
  );
}

/* ───────── 夕陽：漸層天空、落到海面的太陽、波光、帆船、歸鳥 ───────── */
function Sunset({ id }: SceneProps) {
  return (
    <>
      <defs>
        <linearGradient id={id("sky")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5b4a9e" />
          <stop offset="0.35" stopColor="#c8638f" />
          <stop offset="0.62" stopColor="#ff8f6b" />
          <stop offset="0.72" stopColor="#ffc078" />
        </linearGradient>
        <linearGradient id={id("sea")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f3906f" />
          <stop offset="0.5" stopColor="#a65a83" />
          <stop offset="1" stopColor="#4a356f" />
        </linearGradient>
        <radialGradient id={id("glow")} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffe7a8" stopOpacity="0.9" />
          <stop offset="0.5" stopColor="#ffb26b" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ff8f6b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("sun")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff4c7" />
          <stop offset="1" stopColor="#ffc06a" />
        </linearGradient>
        <clipPath id={id("above")}>
          <rect width="360" height="108" />
        </clipPath>
      </defs>
      <rect width="360" height="160" fill={`url(#${id("sky")})`} />
      <circle cx="180" cy="104" r="78" fill={`url(#${id("glow")})`} className="th-glow" />
      {/* 雲 */}
      <g className="th-cloud" opacity="0.85">
        <path d="M40 44 Q56 34 76 40 Q92 30 110 40 Q124 40 126 48 H34 Q34 46 40 44 Z" fill="#ffb7a0" />
        <path d="M34 48 H126" stroke="#ffd5b0" strokeWidth="1.5" strokeLinecap="round" />
      </g>
      <g className="th-cloud" style={d(-12)} opacity="0.8">
        <path d="M232 30 Q246 22 264 27 Q280 18 300 28 Q316 28 318 36 H226 Q226 33 232 30 Z" fill="#f59fa6" />
        <path d="M226 36 H318" stroke="#ffc9b2" strokeWidth="1.5" strokeLinecap="round" />
      </g>
      {/* 太陽（一半沒入海面） */}
      <circle cx="180" cy="108" r="26" fill={`url(#${id("sun")})`} clipPath={`url(#${id("above")})`} />
      {/* 海 */}
      <rect y="108" width="360" height="52" fill={`url(#${id("sea")})`} />
      <path d="M0 108 H360" stroke="#ffd59a" strokeWidth="1" opacity="0.8" />
      <g stroke="#ffe3a6" strokeLinecap="round">
        {[
          [160, 114, 40],
          [166, 120, 28],
          [170, 126, 20],
          [173, 132, 14],
          [176, 138, 8],
          [150, 117, 8],
          [204, 123, 7],
        ].map(([x, y, w], i) => (
          <path key={i} className="th-shimmer" style={d(-i * 0.45)} d={`M${x} ${y} h${w}`} strokeWidth={i < 5 ? 2 : 1.4} />
        ))}
      </g>
      {/* 帆船剪影 */}
      <g className="th-bob" fill="#3e2b57">
        <path d="M254 118 H286 L280 124 H260 Z" />
        <path d="M270 116 V90 L284 114 Z" />
        <path d="M268 116 V96 L258 114 Z" opacity="0.85" />
      </g>
      {/* 歸鳥 */}
      <g className="th-birds" stroke="#4a2f5e" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M110 64 q4 -4 8 0 q4 -4 8 0" />
        <path d="M126 54 q3 -3 6 0 q3 -3 6 0" />
        <path d="M98 56 q2.5 -2.5 5 0 q2.5 -2.5 5 0" />
      </g>
    </>
  );
}
