/**
 * 插畫共用小零件：雲、海鷗、太陽、植物等。
 * 全部用 globals.css 的 token 色（var(--color-...)），平面、圓角、2–3 層深淺。
 */

export const c = {
  sea50: "var(--color-sea-50)",
  sea100: "var(--color-sea-100)",
  sea200: "var(--color-sea-200)",
  sea300: "var(--color-sea-300)",
  sea400: "var(--color-sea-400)",
  sea500: "var(--color-sea-500)",
  sea600: "var(--color-sea-600)",
  sea700: "var(--color-sea-700)",
  sand50: "var(--color-sand-50)",
  sand100: "var(--color-sand-100)",
  sand200: "var(--color-sand-200)",
  sand300: "var(--color-sand-300)",
  leaf50: "var(--color-leaf-50)",
  leaf100: "var(--color-leaf-100)",
  leaf300: "var(--color-leaf-300)",
  leaf500: "var(--color-leaf-500)",
  leaf600: "var(--color-leaf-600)",
  ink900: "var(--color-ink-900)",
  ink700: "var(--color-ink-700)",
  ink500: "var(--color-ink-500)",
  ink300: "var(--color-ink-300)",
  line: "var(--color-line)",
  coral100: "var(--color-coral-100)",
  coral400: "var(--color-coral-400)",
  coral700: "var(--color-coral-700)",
  sun100: "var(--color-sun-100)",
  sun400: "var(--color-sun-400)",
  sun700: "var(--color-sun-700)",
  white: "#fff",
} as const;

/** 圓潤的雲：x,y 為底部中心 */
export function Cloud({ x, y, s = 1, opacity = 0.95 }: { x: number; y: number; s?: number; opacity?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={c.white} opacity={opacity}>
      <path d="M-26 0 a9 9 0 0 1 6 -14 a12 12 0 0 1 22 -6 a10 10 0 0 1 18 6 a8 8 0 0 1 6 14 Z" />
    </g>
  );
}

/** 太陽：外圈柔光＋內圈 */
export function Sun({ x, y, r = 12 }: { x: number; y: number; r?: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r * 1.9} fill={c.sun100} />
      <circle cx={x} cy={y} r={r} fill={c.sun400} />
    </g>
  );
}

/** 海鷗（M 形線條） */
export function Gull({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M-8 0 q4 -5 8 0 q4 -5 8 0"
      fill="none"
      stroke={c.ink500}
      strokeWidth={1.6 / s}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

/** 盆栽：x 為盆底中心、y 為桌面 */
export function Plant({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 -20 C-14 -26 -20 -40 -16 -50 C-6 -44 -2 -32 0 -20 Z" fill={c.leaf500} />
      <path d="M0 -20 C12 -28 22 -36 20 -48 C8 -44 2 -34 0 -20 Z" fill={c.leaf300} />
      <path d="M0 -20 C-2 -34 2 -48 8 -56 C12 -44 6 -30 0 -20 Z" fill={c.leaf600} />
      <path d="M-11 -20 H11 L8 0 H-8 Z" fill={c.coral400} />
      <rect x="-12.5" y="-22" width="25" height="5" rx="2.5" fill={c.coral700} opacity="0.35" />
    </g>
  );
}

/** 圓頂樹：x 為樹幹底、y 為地面 */
export function Tree({ x, y, s = 1, tone = "dark" }: { x: number; y: number; s?: number; tone?: "dark" | "light" }) {
  const main = tone === "dark" ? c.leaf500 : c.leaf300;
  const shade = tone === "dark" ? c.leaf600 : c.leaf500;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-2.5" y="-18" width="5" height="18" rx="2" fill={c.sun700} opacity="0.7" />
      <circle cx="0" cy="-30" r="16" fill={main} />
      <path d="M-14 -24 a16 16 0 0 0 28 0 a14 10 0 0 1 -28 0 Z" fill={shade} opacity="0.6" />
      <circle cx="-5" cy="-36" r="4" fill={c.white} opacity="0.25" />
    </g>
  );
}

/** 松樹：x 為底中心、y 為地面 */
export function Pine({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-1.5" y="-5" width="3" height="5" fill={c.sun700} opacity="0.7" />
      <path d="M0 -30 L9 -14 H5 L11 -4 H-11 L-5 -14 H-9 Z" fill={c.leaf600} strokeLinejoin="round" stroke={c.leaf600} strokeWidth="1.5" />
    </g>
  );
}

/** 小星星（四角） */
export function Sparkle({ x, y, s = 1, fill = c.sun400 }: { x: number; y: number; s?: number; fill?: string }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 -5 Q1 -1 5 0 Q1 1 0 5 Q-1 1 -5 0 Q-1 -1 0 -5 Z"
      fill={fill}
    />
  );
}
