"use client";

import { cn } from "@/lib/cn";
import type { CoverKey } from "@/lib/types";

/**
 * 計時動畫：依房間封面換場景（純 SVG＋CSS keyframes）。
 * - 計時中播放、暫停時停在當下的畫面（animation-play-state）
 * - prefers-reduced-motion 時完全靜止
 * 畫在深 sea 底（計時卡、專注模式）上，用淺色 token。
 */
export function TimerScene({
  cover,
  running,
  height = 120,
  className,
}: {
  cover: CoverKey;
  running: boolean;
  height?: number;
  className?: string;
}) {
  const Scene = SCENES[cover] ?? BoatScene;
  return (
    <svg
      viewBox="0 0 240 120"
      role="img"
      aria-label={`${LABEL[cover] ?? "前進中"}${running ? "" : "（暫停）"}`}
      className={cn("ts-root mx-auto block w-full overflow-visible", className)}
      style={{ height, maxWidth: height * 2 }}
      data-paused={running ? undefined : ""}
    >
      <style>{CSS}</style>
      <Scene />
    </svg>
  );
}

const LABEL: Record<CoverKey, string> = {
  boat: "小船划呀划",
  book: "書頁一頁頁翻",
  run: "小人跑步中",
  code: "電腦打字中",
  pen: "寫字中",
  mountain: "一步步往山頂爬",
};

/** transform-origin（SVG 使用者座標） */
const o = (x: number, y: number): React.CSSProperties => ({ transformOrigin: `${x}px ${y}px`, transformBox: "view-box" });

/* ───────── 划船 ───────── */
const WAVE = (y: number, amp: number) => {
  let d = `M0 ${y}`;
  for (let x = 0; x < 480; x += 40) d += ` q10 ${-amp} 20 0 t20 0`;
  return `${d} L480 120 L0 120 Z`;
};

function BoatScene() {
  return (
    <g>
      <circle cx="200" cy="28" r="12" className="fill-sun-400" opacity="0.9" />
      <g className="ts-cloud">
        <path d="M30 30 a8 8 0 0 1 14 -5 a10 10 0 0 1 18 4 a6 6 0 0 1 0 12 h-30 a6 6 0 0 1 -2 -11 z" className="fill-white" opacity="0.5" />
      </g>
      <g className="ts-wave-back">
        <path d={WAVE(84, 5)} className="fill-sea-300" opacity="0.55" />
      </g>
      <g className="ts-bob" style={o(120, 84)}>
        {/* 槳（在人後面） */}
        <g className="ts-oar" style={o(140, 76)}>
          <line x1="126" y1="64" x2="174" y2="96" className="stroke-sand-300" strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="176" cy="98" rx="7" ry="3" transform="rotate(34 176 98)" className="fill-sand-300" />
        </g>
        {/* 划船的人 */}
        <g className="ts-row" style={o(116, 76)}>
          <line x1="116" y1="76" x2="112" y2="58" className="stroke-sun-400" strokeWidth="10" strokeLinecap="round" />
          <circle cx="111" cy="47" r="7" className="fill-sand-100" />
          <path d="M104 45 a7 7 0 0 1 14 0 z" className="fill-coral-400" />
          <line x1="113" y1="60" x2="127" y2="65" className="stroke-sand-100" strokeWidth="4.5" strokeLinecap="round" />
        </g>
        {/* 船身 */}
        <path d="M74 76 L166 76 Q160 92 142 94 L98 94 Q80 92 74 76 Z" className="fill-coral-400" />
        <path d="M78 80 L162 80" className="stroke-sand-100" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
      </g>
      <g className="ts-wave-front">
        <path d={WAVE(92, 6)} className="fill-sea-200" opacity="0.9" />
      </g>
    </g>
  );
}

/* ───────── 翻書 ───────── */
const LEFT_PAGE = "M120 38 Q96 30 62 34 L62 94 Q96 90 120 98 Z";
const RIGHT_PAGE = "M120 38 Q144 30 178 34 L178 94 Q144 90 120 98 Z";
function PageLines({ side }: { side: "l" | "r" }) {
  const xs = side === "l" ? [70, 112] : [128, 170];
  return (
    <g className="stroke-sand-300" strokeWidth="2" strokeLinecap="round">
      {[48, 56, 64, 72, 80].map((y, i) => (
        <line key={y} x1={xs[0]} y1={y} x2={i === 4 ? (xs[0] + xs[1]) / 2 : xs[1]} y2={y} />
      ))}
    </g>
  );
}
function BookScene() {
  return (
    <g>
      <ellipse cx="120" cy="104" rx="70" ry="5" className="fill-sea-700" opacity="0.35" />
      {/* 書籤緞帶從書脊底下垂出來，不會跟翻動的書頁打架 */}
      <path d="M116 98 L116 116 L119.5 112.5 L123 116 L123 98 Z" className="fill-sun-400" />
      <path d="M120 42 Q94 34 56 38 L56 100 Q94 96 120 104 Q146 96 184 100 L184 38 Q146 34 120 42 Z" className="fill-coral-400" />
      <path d={LEFT_PAGE} className="fill-white" />
      <PageLines side="l" />
      <path d={RIGHT_PAGE} className="fill-white" />
      <PageLines side="r" />
      <line x1="120" y1="38" x2="120" y2="98" className="stroke-sand-300" strokeWidth="1.5" />
      {/* 正在翻的那頁 */}
      <g className="ts-flip" style={o(120, 66)}>
        <path d={RIGHT_PAGE} className="fill-white stroke-sand-300" strokeWidth="1.2" />
        <PageLines side="r" />
      </g>
      <g className="ts-spark">
        <path d="M196 30 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 z" className="fill-sun-400" />
      </g>
    </g>
  );
}

/* ───────── 跑步 ───────── */
/** 一條腿：大腿在髖關節轉、小腿在膝蓋轉（巢狀），腳掌朝前 */
function Leg({ far }: { far?: boolean }) {
  const limb = far ? "stroke-sand-300" : "stroke-sand-100";
  return (
    <g className={cn("ts-thigh", far && "ts-far")} style={o(118, 62)}>
      <line x1="118" y1="62" x2="118" y2="82" className={far ? "stroke-sea-300" : "stroke-sea-200"} strokeWidth="9" strokeLinecap="round" />
      <g className={cn("ts-shin", far && "ts-far")} style={o(118, 82)}>
        <line x1="118" y1="82" x2="118" y2="100" className={limb} strokeWidth="7" strokeLinecap="round" />
        <path d="M115 99 L126 99 Q128 103 124 103 L115 103 Z" className={far ? "fill-ink-500" : "fill-ink-700"} />
      </g>
    </g>
  );
}
/** 一隻手：上臂在肩膀轉、前臂在手肘轉，手肘彎著往前 */
function Arm({ far }: { far?: boolean }) {
  const limb = far ? "stroke-sand-300" : "stroke-sand-100";
  return (
    <g className={cn("ts-arm", far && "ts-far")} style={o(122, 39)}>
      <line x1="122" y1="39" x2="122" y2="52" className={limb} strokeWidth="5.5" strokeLinecap="round" />
      <line x1="122" y1="39" x2="122" y2="44" className={far ? "stroke-coral-700" : "stroke-coral-400"} strokeWidth="7.5" strokeLinecap="round" />
      <g className={cn("ts-fore", far && "ts-far")} style={o(122, 52)}>
        <line x1="122" y1="52" x2="122" y2="63" className={limb} strokeWidth="5.5" strokeLinecap="round" />
      </g>
    </g>
  );
}
function RunScene() {
  return (
    <g>
      <circle cx="40" cy="30" r="10" className="fill-sun-400" opacity="0.85" />
      <line x1="0" y1="102" x2="240" y2="102" className="stroke-white" strokeWidth="2" opacity="0.35" />
      <line x1="0" y1="109" x2="240" y2="109" className="ts-ground stroke-white" strokeWidth="2.5" strokeDasharray="14 22" strokeLinecap="round" opacity="0.4" />
      <g className="stroke-white" strokeWidth="2.5" strokeLinecap="round" opacity="0.55">
        <line className="ts-speed" x1="70" y1="44" x2="88" y2="44" />
        <line className="ts-speed ts-speed-2" x1="62" y1="58" x2="84" y2="58" />
        <line className="ts-speed ts-speed-3" x1="74" y1="72" x2="90" y2="72" />
      </g>
      <g className="ts-body">
        <Arm far />
        <Leg far />
        {/* 身體微微前傾 */}
        <line x1="123" y1="38" x2="118" y2="61" className="stroke-coral-400" strokeWidth="11" strokeLinecap="round" />
        <circle cx="127" cy="25" r="8.5" className="fill-sand-100" />
        <path d="M119 23 a8.5 8.5 0 0 1 16.5 -2 l-3 1 q-6 -3 -13.5 1 z" className="fill-ink-700" />
        <Leg />
        <Arm />
      </g>
    </g>
  );
}

/* ───────── 打程式 ───────── */
const CODE_LINES = [
  { x: 80, w: 34, c: "stroke-coral-400" },
  { x: 88, w: 46, c: "stroke-sea-300" },
  { x: 96, w: 30, c: "stroke-leaf-300" },
  { x: 96, w: 50, c: "stroke-sun-400" },
  { x: 88, w: 22, c: "stroke-sea-300" },
  { x: 80, w: 12, c: "stroke-coral-400" },
];
function CodeScene() {
  return (
    <g>
      <rect x="66" y="18" width="108" height="72" rx="7" className="fill-sand-100" />
      <rect x="71" y="23" width="98" height="62" rx="4" className="fill-ink-900" />
      {CODE_LINES.map((l, i) => (
        <line
          key={i}
          x1={l.x}
          y1={33 + i * 9}
          x2={l.x + l.w}
          y2={33 + i * 9}
          className={cn("ts-type", l.c)}
          style={{ ...o(l.x, 33 + i * 9), animationName: `ts-type-${i}` }}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      ))}
      <rect x="160" y="74" width="2.5" height="7" className="ts-cursor fill-white" />
      <path d="M58 90 L182 90 L196 100 Q196 103 192 103 L48 103 Q44 103 44 100 Z" className="fill-sand-300" />
      <rect x="104" y="92" width="32" height="4" rx="2" className="fill-sand-100" />
      {/* 咖啡 */}
      <g>
        <path d="M200 84 h16 v12 a5 5 0 0 1 -5 5 h-6 a5 5 0 0 1 -5 -5 z" className="fill-coral-400" />
        <path d="M216 88 a4 4 0 0 1 0 8" className="stroke-coral-400" strokeWidth="2.5" fill="none" />
        <path className="ts-steam stroke-white" d="M204 78 q-3 -5 0 -9 t0 -9" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path className="ts-steam ts-steam-2 stroke-white" d="M211 78 q-3 -5 0 -9 t0 -9" strokeWidth="2" fill="none" strokeLinecap="round" />
      </g>
    </g>
  );
}

/* ───────── 寫字 ───────── */
const SCRIBBLE = (() => {
  let d = "M60 64";
  for (let i = 0; i < 7; i++) d += i === 0 ? " q4 -12 8 0 t8 0" : " t8 0 t8 0";
  return d;
})();
function PenScene() {
  return (
    <g>
      <g transform="rotate(-3 120 66)">
        <rect x="38" y="28" width="164" height="78" rx="6" className="fill-white" />
        <g className="stroke-sea-100" strokeWidth="1.5">
          <line x1="48" y1="48" x2="192" y2="48" />
          <line x1="48" y1="70" x2="192" y2="70" />
          <line x1="48" y1="92" x2="192" y2="92" />
        </g>
        <path d="M54 86 q6 -10 14 0 t16 -2 t20 1" className="stroke-sea-300" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <path d={SCRIBBLE} pathLength={100} className="ts-ink stroke-sea-600" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {/* 握筆的手：筆尖在 (60,64) */}
        <g className="ts-pen-x">
          <g className="ts-pen-y">
            <g className="ts-pen-lift">
              <line x1="60" y1="64" x2="88" y2="26" className="stroke-sun-400" strokeWidth="5.5" strokeLinecap="round" />
              <path d="M58 67 L60 59 L64 62 Z" className="fill-ink-900" />
              <path d="M130 2 L96 30" className="stroke-coral-400" strokeWidth="16" strokeLinecap="round" />
              <ellipse cx="78" cy="44" rx="11" ry="9" transform="rotate(-35 78 44)" className="fill-sand-100" />
              <ellipse cx="70" cy="50" rx="4.5" ry="3.5" transform="rotate(-35 70 50)" className="fill-sand-100" />
            </g>
          </g>
        </g>
      </g>
    </g>
  );
}

/* ───────── 爬山 ───────── */
function MountainScene() {
  return (
    <g>
      <g className="ts-cloud">
        <path d="M168 26 a7 7 0 0 1 12 -4 a9 9 0 0 1 16 3 a5 5 0 0 1 0 10 h-26 a5 5 0 0 1 -2 -9 z" className="fill-white" opacity="0.55" />
      </g>
      <path d="M120 106 L178 50 L236 106 Z" className="fill-sea-300" opacity="0.6" />
      <path d="M14 106 L110 22 L206 106 Z" className="fill-sand-300" />
      <path d="M110 22 L95 35 L102 33 L109 39 L117 32 L125 35 Z" className="fill-white" />
      <circle cx="36" cy="100" r="7" className="fill-leaf-500" />
      <circle cx="190" cy="101" r="6" className="fill-leaf-500" />
      <line x1="110" y1="22" x2="110" y2="6" className="stroke-sand-100" strokeWidth="2" strokeLinecap="round" />
      <path className="ts-flag fill-coral-400" style={o(110, 10)} d="M110 6 L124 10 L110 14 Z" />
      {/* 登山的人：腳底在斜坡上 */}
      <g className="ts-climb">
        <g transform="translate(40 84) rotate(10) scale(1.35)">
          <g className="ts-step" style={o(0, -8)}>
            <line x1="0" y1="-8" x2="-1" y2="0" className="stroke-ink-700" strokeWidth="3" strokeLinecap="round" />
          </g>
          <g className="ts-step ts-step-2" style={o(0, -8)}>
            <line x1="0" y1="-8" x2="1" y2="0" className="stroke-ink-900" strokeWidth="3" strokeLinecap="round" />
          </g>
          <rect x="-6" y="-17" width="5" height="8" rx="1.5" className="fill-sun-400" />
          <line x1="0" y1="-8" x2="1.5" y2="-16" className="stroke-coral-400" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="3" cy="-20" r="3.2" className="fill-sand-100" />
          <line x1="2" y1="-14" x2="7" y2="-9" className="stroke-sand-100" strokeWidth="2" strokeLinecap="round" />
          <line x1="7" y1="-12" x2="9" y2="1" className="stroke-sand-100" strokeWidth="1.3" strokeLinecap="round" />
        </g>
      </g>
    </g>
  );
}

const SCENES: Record<CoverKey, () => React.ReactElement> = {
  boat: BoatScene,
  book: BookScene,
  run: RunScene,
  code: CodeScene,
  pen: PenScene,
  mountain: MountainScene,
};

/* 打字：每一行依序打出來（steps 像一個字一個字），最後一起清掉再重來 */
const typeKeyframes = CODE_LINES.map((_, i) => {
  const start = 4 + i * 13;
  const end = start + 10;
  return `@keyframes ts-type-${i}{0%,${start}%{transform:scaleX(0)}${end}%,90%{transform:scaleX(1)}96%,100%{transform:scaleX(0)}}`;
}).join("");

const RUN = 0.72;
const CSS = `
.ts-root[data-paused] *{animation-play-state:paused!important}
.ts-cloud{animation:ts-drift 14s ease-in-out infinite alternate}
@keyframes ts-drift{to{transform:translateX(18px)}}

.ts-wave-back{animation:ts-wave 5s linear infinite}
.ts-wave-front{animation:ts-wave 3.2s linear infinite reverse}
@keyframes ts-wave{from{transform:translateX(-40px)}to{transform:translateX(-80px)}}
.ts-bob{animation:ts-bob 2.4s ease-in-out infinite}
@keyframes ts-bob{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-3px) rotate(2deg)}}
.ts-row{animation:ts-row 1.6s ease-in-out infinite}
@keyframes ts-row{0%,100%{transform:rotate(-14deg)}50%{transform:rotate(12deg)}}
.ts-oar{animation:ts-oar 1.6s ease-in-out infinite}
@keyframes ts-oar{0%,100%{transform:translateX(-5px) rotate(-12deg)}50%{transform:translateX(3px) rotate(14deg)}}

.ts-flip{animation:ts-flip 3.4s cubic-bezier(.45,.05,.35,1) infinite}
@keyframes ts-flip{0%,10%{transform:scaleX(1) skewY(0);opacity:0}14%{opacity:1;transform:scaleX(1) skewY(0)}48%{transform:scaleX(.03) skewY(-7deg)}84%{transform:scaleX(-1) skewY(0);opacity:1}94%,100%{transform:scaleX(-1) skewY(0);opacity:0}}
.ts-spark{animation:ts-spark 3.4s ease-in-out infinite;transform-origin:198px 37px}
@keyframes ts-spark{0%,40%{opacity:0;transform:scale(.4)}60%{opacity:1;transform:scale(1)}85%,100%{opacity:0;transform:scale(.6)}}

.ts-body{animation:ts-bounce ${RUN / 2}s ease-in-out infinite;animation-delay:-${RUN * 0.1}s}
@keyframes ts-bounce{0%,100%{transform:translateY(1px)}50%{transform:translateY(-3px)}}
.ts-thigh{animation:ts-thigh ${RUN}s linear infinite}
.ts-shin{animation:ts-shin ${RUN}s linear infinite}
.ts-arm{animation:ts-arm ${RUN}s ease-in-out infinite}
.ts-fore{animation:ts-fore ${RUN}s ease-in-out infinite}
.ts-far{animation-delay:-${RUN / 2}s}
@keyframes ts-thigh{0%,100%{transform:rotate(-38deg)}20%{transform:rotate(-12deg)}40%{transform:rotate(18deg)}55%{transform:rotate(32deg)}72%{transform:rotate(12deg)}86%{transform:rotate(-28deg)}}
@keyframes ts-shin{0%,100%{transform:rotate(18deg)}20%{transform:rotate(22deg)}40%{transform:rotate(18deg)}55%{transform:rotate(48deg)}72%{transform:rotate(108deg)}86%{transform:rotate(78deg)}}
@keyframes ts-arm{0%,100%{transform:rotate(42deg)}50%{transform:rotate(-48deg)}}
@keyframes ts-fore{0%,100%{transform:rotate(-62deg)}50%{transform:rotate(-112deg)}}
.ts-ground{animation:ts-ground ${RUN}s linear infinite}
@keyframes ts-ground{to{stroke-dashoffset:36}}
.ts-speed{animation:ts-speed .9s linear infinite}
.ts-speed-2{animation-delay:-.3s}
.ts-speed-3{animation-delay:-.6s}
@keyframes ts-speed{0%{transform:translateX(16px);opacity:0}30%{opacity:1}100%{transform:translateX(-30px);opacity:0}}

.ts-type{animation:5.5s steps(5,end) infinite}
${typeKeyframes}
.ts-cursor{animation:ts-blink 1s steps(1) infinite}
@keyframes ts-blink{50%{opacity:0}}
.ts-steam{animation:ts-steam 2.4s ease-in-out infinite}
.ts-steam-2{animation-delay:-1.2s}
@keyframes ts-steam{0%{opacity:0;transform:translateY(4px)}40%{opacity:.7}100%{opacity:0;transform:translateY(-6px)}}

.ts-ink{stroke-dasharray:100;animation:ts-ink 4s linear infinite}
@keyframes ts-ink{0%{stroke-dashoffset:100;opacity:1}75%{stroke-dashoffset:0;opacity:1}90%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}
.ts-pen-x{animation:ts-pen-x 4s linear infinite}
@keyframes ts-pen-x{0%{transform:translateX(0)}75%{transform:translateX(120px)}86%{transform:translateX(120px)}100%{transform:translateX(0)}}
.ts-pen-y{animation:ts-pen-y .4s linear infinite}
@keyframes ts-pen-y{0%,50%,100%{transform:translateY(0)}25%{transform:translateY(-6px)}75%{transform:translateY(6px)}}
.ts-pen-lift{animation:ts-pen-lift 4s ease-in-out infinite}
@keyframes ts-pen-lift{0%,74%{transform:translateY(0)}80%,94%{transform:translateY(-10px)}100%{transform:translateY(0)}}

.ts-climb{animation:ts-climb 8s linear infinite}
@keyframes ts-climb{0%{transform:translate(0,0);opacity:0}6%{opacity:1}88%{opacity:1}100%{transform:translate(58px,-50.8px);opacity:0}}
.ts-step{animation:ts-step .7s ease-in-out infinite}
.ts-step-2{animation-delay:-.35s}
@keyframes ts-step{0%,100%{transform:rotate(-28deg)}50%{transform:rotate(22deg)}}
.ts-flag{animation:ts-flag 1.2s ease-in-out infinite}
@keyframes ts-flag{0%,100%{transform:scaleX(1)}50%{transform:scaleX(.75)}}

@media (prefers-reduced-motion:reduce){.ts-root *{animation:none!important}.ts-ink{stroke-dashoffset:0}}
`;
