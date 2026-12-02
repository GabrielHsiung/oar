import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { CoverKey } from "@/lib/types";
import { Cloud, Gull, Pine, Plant, Sparkle, Sun, Tree, c } from "./parts";

/**
 * 房間封面場景插畫（純 SVG）。viewBox 360×160，以 slice 填滿容器，
 * 重要內容集中在中間帶（y 20–140），手機寬度裁切後依然完整。
 */
export function CoverArt({ cover, className }: { cover: CoverKey; className?: string }) {
  const Scene = SCENES[cover] ?? BoatScene;
  return (
    <svg
      viewBox="0 0 360 160"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
      data-cover={cover}
      className={cn("block overflow-hidden rounded-3xl bg-sea-50", className)}
    >
      <Scene />
    </svg>
  );
}

const SCENES: Record<CoverKey, () => ReactNode> = {
  boat: BoatScene,
  book: BookScene,
  run: RunScene,
  code: CodeScene,
  pen: PenScene,
  mountain: MountainScene,
};

/* ───────── boat：海上帆船、燈塔、雲、海鷗 ───────── */
function BoatScene() {
  return (
    <>
      <rect width="360" height="160" fill={c.sea50} />
      <Sun x={64} y={46} r={11} />
      <Cloud x={118} y={44} s={0.9} />
      <Cloud x={250} y={32} s={0.65} />
      <Gull x={226} y={62} />
      <Gull x={242} y={54} s={0.75} />

      {/* 遠方小島＋燈塔 */}
      <path d="M248 108 Q262 86 290 84 Q318 84 336 108 Z" fill={c.leaf300} />
      <path d="M270 108 Q284 94 300 94 Q316 96 326 108 Z" fill={c.leaf500} />
      <path d="M292 56 H308 L311 98 H289 Z" fill={c.white} />
      <path d="M291.2 70 H308.8 L309.5 80 H290.5 Z" fill={c.coral400} />
      <path d="M290 88 H310 L310.6 96 H289.4 Z" fill={c.coral400} />
      <rect x="290" y="48" width="20" height="9" rx="2" fill={c.sun100} stroke={c.sea600} strokeWidth="1.5" />
      <path d="M288 49 Q300 36 312 49 Z" fill={c.sea600} />
      <path d="M310 51 L340 44 V60 Z" fill={c.sun100} opacity="0.8" />
      <circle cx="300" cy="52.5" r="2.4" fill={c.sun400} />

      {/* 海：三層 */}
      <path d="M0 104 H360 V160 H0 Z" fill={c.sea200} />
      <path d="M0 122 Q30 116 60 122 T120 122 T180 122 T240 122 T300 122 T360 122 V160 H0 Z" fill={c.sea300} />
      <path d="M0 142 Q30 136 60 142 T120 142 T180 142 T240 142 T300 142 T360 142 V160 H0 Z" fill={c.sea400} opacity="0.7" />

      {/* 帆船 */}
      <g transform="translate(174 118)">
        <path d="M-34 4 Q0 12 34 4" stroke={c.white} strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
        <line x1="0" y1="-6" x2="0" y2="-70" stroke={c.ink700} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M2.5 -66 Q34 -40 30 -12 H2.5 Z" fill={c.white} />
        <path d="M2.5 -66 Q20 -48 22 -12 H30 Q34 -40 2.5 -66 Z" fill={c.sea100} />
        <path d="M-2.5 -54 Q-24 -32 -20 -12 H-2.5 Z" fill={c.sea100} />
        <path d="M0 -70 l13 4 l-13 4 Z" fill={c.coral400} />
        <path d="M-34 -8 H36 Q32 6 16 8 H-18 Q-30 6 -34 -8 Z" fill={c.sea600} />
        <path d="M-34 -8 H36 Q35.5 -3 34 0 H-32 Q-33.5 -3 -34 -8 Z" fill={c.sea700} />
        <circle cx="-12" cy="0" r="2.2" fill={c.white} />
        <circle cx="0" cy="0" r="2.2" fill={c.white} />
        <circle cx="12" cy="0" r="2.2" fill={c.white} />
      </g>

      {/* 浪花 */}
      <g fill="none" stroke={c.white} strokeWidth="2" strokeLinecap="round" opacity="0.85">
        <path d="M34 132 q6 -4 12 0 t12 0" />
        <path d="M232 136 q6 -4 12 0 t12 0" />
        <path d="M318 128 q5 -3 10 0" />
        <path d="M90 112 q5 -3 10 0" />
      </g>
    </>
  );
}

/* ───────── book：書桌、打開的書、檯燈、植物、窗外光 ───────── */
function BookScene() {
  return (
    <>
      <rect width="360" height="160" fill={c.sand100} />
      {/* 窗 */}
      <rect x="34" y="20" width="96" height="78" rx="10" fill={c.white} />
      <rect x="40" y="26" width="84" height="66" rx="6" fill={c.sea100} />
      <circle cx="104" cy="44" r="9" fill={c.sun100} />
      <Cloud x={70} y={52} s={0.55} />
      <path d="M40 80 Q62 66 86 76 Q104 68 124 78 V92 H40 Z" fill={c.leaf300} />
      <rect x="80" y="26" width="4" height="66" fill={c.white} />
      <rect x="40" y="57" width="84" height="4" fill={c.white} />
      <rect x="28" y="96" width="108" height="6" rx="3" fill={c.sand300} />
      {/* 窗外光 */}
      <path d="M124 26 L250 116 H170 L124 92 Z" fill={c.white} opacity="0.35" />

      {/* 掛畫小框 */}
      <rect x="224" y="30" width="30" height="24" rx="4" fill={c.white} />
      <path d="M228 50 L236 40 L242 46 L246 42 L250 50 Z" fill={c.sea300} />

      {/* 桌子 */}
      <rect x="0" y="116" width="360" height="44" fill={c.sand200} />
      <rect x="0" y="114" width="360" height="6" rx="3" fill={c.sand300} />

      <Plant x={66} y={116} s={0.9} />

      {/* 打開的書 */}
      <g transform="translate(184 116)">
        <path d="M-58 -2 Q-30 -8 0 -2 Q30 -8 58 -2 V4 H-58 Z" fill={c.coral700} />
        <path d="M0 -4 Q-24 -14 -54 -8 L-54 -38 Q-24 -44 0 -34 Z" fill={c.white} />
        <path d="M0 -4 Q24 -14 54 -8 L54 -38 Q24 -44 0 -34 Z" fill={c.sand50} />
        <path d="M0 -34 V-4" stroke={c.sand300} strokeWidth="1.5" />
        <g stroke={c.ink300} strokeWidth="1.6" strokeLinecap="round" fill="none">
          <path d="M-44 -31 Q-26 -35 -10 -30" />
          <path d="M-44 -25 Q-26 -29 -10 -24" />
          <path d="M-44 -19 Q-30 -22 -18 -18" />
          <path d="M10 -30 Q26 -35 44 -31" />
          <path d="M10 -24 Q26 -29 44 -25" />
          <path d="M10 -18 Q24 -22 36 -19" />
        </g>
        <path d="M6 -6 V8 l3 -3 l3 3 V-8" fill={c.coral400} />
      </g>

      {/* 馬克杯 */}
      <g transform="translate(106 116)">
        <rect x="-10" y="-20" width="20" height="20" rx="4" fill={c.sea400} />
        <path d="M10 -15 a5 5 0 0 1 0 10" fill="none" stroke={c.sea400} strokeWidth="3" />
        <path d="M-3 -26 q3 -4 0 -8 M3 -26 q3 -4 0 -8" stroke={c.white} strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </g>

      {/* 檯燈 */}
      <g transform="translate(310 116)">
        <path d="M-30 -50 L-62 0 H-6 Z" fill={c.sun100} opacity="0.7" />
        <rect x="-14" y="-5" width="28" height="5" rx="2.5" fill={c.ink700} />
        <path d="M0 -5 L8 -40 L-20 -62" stroke={c.ink700} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M-12 -70 L-38 -54 Q-36 -46 -28 -44 L-6 -60 Z" fill={c.sun400} />
        <circle cx="8" cy="-40" r="3" fill={c.ink700} />
      </g>
    </>
  );
}

/* ───────── run：公園跑道、樹、太陽、奔跑剪影 ───────── */
function RunScene() {
  return (
    <>
      <rect width="360" height="160" fill={c.sea50} />
      <Sun x={292} y={42} r={12} />
      <Cloud x={92} y={40} s={0.8} />
      <Cloud x={208} y={30} s={0.55} />
      {/* 遠山丘 */}
      <path d="M0 96 Q60 70 130 88 Q200 64 270 86 Q320 74 360 84 V160 H0 Z" fill={c.leaf100} />
      <path d="M0 108 Q90 92 180 104 Q270 92 360 104 V160 H0 Z" fill={c.leaf300} />

      <Tree x={36} y={108} s={0.9} />
      <Tree x={62} y={106} s={0.65} tone="light" />
      <Tree x={318} y={106} s={1} />
      <Tree x={292} y={106} s={0.6} tone="light" />
      <Pine x={250} y={102} s={0.7} />

      {/* 跑道 */}
      <path d="M0 118 Q180 102 360 118 V160 H0 Z" fill={c.coral400} />
      <path d="M0 118 Q180 102 360 118" stroke={c.white} strokeWidth="2.5" fill="none" />
      <path d="M0 136 Q180 120 360 136" stroke={c.white} strokeWidth="1.6" fill="none" strokeDasharray="10 8" opacity="0.8" />
      <path d="M0 154 Q180 138 360 154" stroke={c.white} strokeWidth="1.6" fill="none" opacity="0.8" />
      <path d="M0 160 V154 Q180 138 360 154 V160 Z" fill={c.leaf500} />

      {/* 奔跑的人：扁平剪影，頭身比約 1:6；手腳前後交錯，遠側手腳顏色較淺 */}
      <g transform="translate(176 116)" strokeLinecap="round" strokeLinejoin="round" fill="none">
        {/* 遠側：右手往後擺、右腿往後蹬 */}
        <path d="M2 -49 L-7 -41 L-15 -45" stroke={c.sea500} strokeWidth="4.6" />
        <path d="M-3 -31 L-9 -17 L-21 -11" stroke={c.sea500} strokeWidth="5.4" />
        <path d="M-22.5 -11.5 L-16.5 -5" stroke={c.sun400} strokeWidth="5" />
        {/* 軀幹（微微前傾） */}
        <path d="M3 -49 L-3 -31" stroke={c.sea700} strokeWidth="9" />
        {/* 近側：左腿抬膝往前、左手往前 */}
        <path d="M-3 -31 L10 -23 L7 -9" stroke={c.sea700} strokeWidth="5.6" />
        <path d="M5 -8.5 L13.5 -7.5" stroke={c.sun400} strokeWidth="5" />
        <path d="M3 -48 L11 -40 L18 -47" stroke={c.sea700} strokeWidth="4.8" />
        {/* 頭 */}
        <circle cx="7" cy="-58.5" r="5.8" fill={c.sea700} />
      </g>
      {/* 速度線 */}
      <g stroke={c.white} strokeWidth="2" strokeLinecap="round" opacity="0.9">
        <path d="M132 76 H148" />
        <path d="M126 86 H144" />
        <path d="M136 96 H150" />
      </g>
    </>
  );
}

/* ───────── code：筆電程式碼、咖啡、便利貼 ───────── */
function CodeScene() {
  const lines: [number, number, string][] = [
    [0, 30, c.sea300],
    [8, 44, c.leaf300],
    [16, 26, c.sun400],
    [16, 34, c.white],
    [8, 20, c.coral400],
    [0, 14, c.sea300],
    [0, 38, c.leaf300],
  ];
  return (
    <>
      <rect width="360" height="160" fill={c.sea50} />
      {/* 牆上便利貼 */}
      <g transform="rotate(-6 54 46)">
        <rect x="34" y="26" width="38" height="38" rx="4" fill={c.sun100} />
        <rect x="34" y="26" width="38" height="8" rx="3" fill={c.sun400} opacity="0.6" />
        <path d="M41 44 H64 M41 52 H58" stroke={c.sun700} strokeWidth="2" strokeLinecap="round" opacity="0.5" />
      </g>
      <g transform="rotate(5 84 72)">
        <rect x="68" y="56" width="32" height="32" rx="4" fill={c.coral100} />
        <path d="M74 68 l4 4 l8 -9" stroke={c.coral400} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M74 80 H92" stroke={c.coral400} strokeWidth="2" strokeLinecap="round" opacity="0.6" />
      </g>
      <g transform="rotate(-3 300 40)">
        <rect x="284" y="24" width="32" height="32" rx="4" fill={c.leaf100} />
        <path d="M290 36 H310 M290 44 H304" stroke={c.leaf600} strokeWidth="2" strokeLinecap="round" opacity="0.6" />
      </g>

      {/* 桌子 */}
      <rect x="0" y="120" width="360" height="40" fill={c.sand200} />
      <rect x="0" y="118" width="360" height="6" rx="3" fill={c.sand300} />

      {/* 筆電 */}
      <g transform="translate(180 0)">
        <rect x="-70" y="28" width="140" height="88" rx="9" fill={c.ink700} />
        <rect x="-63" y="35" width="126" height="74" rx="5" fill={c.ink900} />
        <circle cx="-55" cy="42" r="2" fill={c.coral400} />
        <circle cx="-48" cy="42" r="2" fill={c.sun400} />
        <circle cx="-41" cy="42" r="2" fill={c.leaf500} />
        {lines.map(([indent, w, color], i) => {
          const y = 52 + i * 8;
          const x = -54 + indent;
          return <rect key={i} x={i === 3 ? x + 32 : x} y={y} width={w} height="4" rx="2" fill={color} opacity={i === 3 ? 0.5 : 0.95} />;
        })}
        <rect x="-16" y="100" width="7" height="4" rx="1" fill={c.white} opacity="0.85" />
        <path d="M-82 116 H82 Q80 124 72 124 H-72 Q-80 124 -82 116 Z" fill={c.ink300} />
        <rect x="-14" y="116" width="28" height="3" rx="1.5" fill={c.ink500} />
      </g>

      {/* 咖啡 */}
      <g transform="translate(290 122)">
        <ellipse cx="0" cy="0" rx="20" ry="4" fill={c.sand300} />
        <path d="M-13 -30 H13 L11 -4 Q10 0 6 0 H-6 Q-10 0 -11 -4 Z" fill={c.white} />
        <path d="M-12.4 -22 H12.4 L11.8 -14 H-11.8 Z" fill={c.sea400} />
        <path d="M13 -24 a7 7 0 0 1 0 14" fill="none" stroke={c.white} strokeWidth="4" />
        <path d="M-4 -36 q4 -5 0 -10 M4 -36 q4 -5 0 -10" stroke={c.white} strokeWidth="2" fill="none" strokeLinecap="round" />
      </g>

      <Plant x={66} y={120} s={0.75} />
    </>
  );
}

/* ───────── pen：書本堆、筆記本與筆、時鐘、檯燈 ───────── */
function PenScene() {
  return (
    <>
      <rect width="360" height="160" fill={c.sand100} />
      {/* 時鐘 */}
      <g transform="translate(178 46)">
        <circle r="22" fill={c.white} />
        <circle r="22" fill="none" stroke={c.sea500} strokeWidth="4" />
        {[0, 90, 180, 270].map((a) => (
          <rect key={a} x="-1" y="-17" width="2" height="4" rx="1" fill={c.ink300} transform={`rotate(${a})`} />
        ))}
        <path d="M0 0 V-12 M0 0 L8 5" stroke={c.ink700} strokeWidth="2.4" strokeLinecap="round" />
        <circle r="2.4" fill={c.coral400} />
      </g>
      {/* 牆上日曆小卡 */}
      <g transform="translate(250 26)">
        <rect width="34" height="36" rx="5" fill={c.white} />
        <rect width="34" height="10" rx="4" fill={c.coral400} />
        <g fill={c.sand300}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={i} x={5 + (i % 3) * 9} y={15 + Math.floor(i / 3) * 9} width="6" height="5" rx="1.5" />
          ))}
        </g>
        <rect x="23" y="24" width="6" height="5" rx="1.5" fill={c.leaf500} />
      </g>

      {/* 桌子 */}
      <rect x="0" y="118" width="360" height="42" fill={c.sand200} />
      <rect x="0" y="116" width="360" height="6" rx="3" fill={c.sand300} />

      {/* 書本堆 */}
      <g transform="translate(76 116)">
        <rect x="-42" y="-14" width="84" height="14" rx="3" fill={c.sea500} />
        <rect x="34" y="-12" width="6" height="10" rx="1" fill={c.white} opacity="0.9" />
        <rect x="-36" y="-27" width="74" height="13" rx="3" fill={c.leaf500} />
        <rect x="30" y="-25" width="6" height="9" rx="1" fill={c.white} opacity="0.9" />
        <rect x="-40" y="-40" width="76" height="13" rx="3" fill={c.coral400} />
        <rect x="28" y="-38" width="6" height="9" rx="1" fill={c.white} opacity="0.9" />
        <rect x="-32" y="-52" width="60" height="12" rx="3" fill={c.sun400} />
        <rect x="-20" y="-48" width="22" height="3" rx="1.5" fill={c.white} opacity="0.6" />
        <rect x="-10" y="-8" width="30" height="3" rx="1.5" fill={c.white} opacity="0.5" />
        {/* 書籤 */}
        <path d="M-24 -40 V-30 l3 -3 l3 3 V-40" fill={c.sea700} />
      </g>

      {/* 筆記本與筆 */}
      <g transform="translate(186 118) rotate(-4)">
        <rect x="-38" y="-30" width="76" height="30" rx="4" fill={c.white} />
        <rect x="-38" y="-30" width="9" height="30" rx="3" fill={c.sea300} />
        <g stroke={c.sea200} strokeWidth="1.6" strokeLinecap="round" fill="none">
          <path d="M-22 -22 H30 M-22 -15 H30 M-22 -8 H18" />
        </g>
        <path d="M-20 -22 H6" stroke={c.ink500} strokeWidth="1.8" strokeLinecap="round" />
        <path d="M-20 -15 H14" stroke={c.ink500} strokeWidth="1.8" strokeLinecap="round" />
        <g transform="translate(16 -26) rotate(28)">
          <rect x="-3" y="-30" width="6" height="30" rx="2" fill={c.sun400} />
          <rect x="-3" y="-34" width="6" height="5" rx="2" fill={c.coral400} />
          <path d="M-3 0 L0 7 L3 0 Z" fill={c.sand300} />
          <path d="M-1 4.5 L0 7 L1 4.5 Z" fill={c.ink700} />
        </g>
      </g>

      {/* 螢光筆 */}
      <g transform="translate(250 112) rotate(-12)">
        <rect x="-14" y="-3.5" width="24" height="7" rx="3" fill={c.leaf300} />
        <rect x="10" y="-3" width="6" height="6" rx="1.5" fill={c.leaf600} />
      </g>

      {/* 檯燈 */}
      <g transform="translate(316 118)">
        <path d="M-40 -60 L-64 0 H-10 Z" fill={c.sun100} opacity="0.7" />
        <rect x="-12" y="-5" width="24" height="5" rx="2.5" fill={c.sea700} />
        <path d="M0 -5 V-44 Q0 -64 -22 -64" stroke={c.sea700} strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M-12 -70 Q-40 -72 -44 -56 H-18 Q-16 -64 -12 -70 Z" fill={c.sea500} />
        <rect x="-38" y="-58" width="14" height="3" rx="1.5" fill={c.sun400} />
      </g>
    </>
  );
}

/* ───────── mountain：山峰、旗子、小徑、雲 ───────── */
function MountainScene() {
  return (
    <>
      <rect width="360" height="160" fill={c.sea50} />
      <Sun x={64} y={44} r={10} />
      <Cloud x={276} y={44} s={0.85} />
      <Cloud x={110} y={70} s={0.6} opacity={0.9} />
      <Gull x={232} y={60} s={0.8} />

      {/* 遠山 */}
      <path d="M-10 120 L60 64 Q66 59 72 64 L120 100 L150 82 L200 120 Z" fill={c.sea200} />
      <path d="M220 120 L274 72 Q280 67 286 72 L370 120 Z" fill={c.sea200} />
      {/* 主峰 */}
      <path d="M90 128 L174 34 Q180 28 186 34 L280 128 Z" fill={c.sea400} />
      <path d="M180 30 Q183 31 186 34 L280 128 H200 Q190 100 196 80 Q186 60 180 30 Z" fill={c.sea500} />
      {/* 雪頂 */}
      <path d="M163 47 L174 34 Q180 28 186 34 L198 48 L190 54 L182 46 L174 54 L168 50 Z" fill={c.white} />
      {/* 旗子 */}
      <line x1="180" y1="31" x2="180" y2="15" stroke={c.ink700} strokeWidth="2" strokeLinecap="round" />
      <path d="M181 16 Q189 13 195 18 Q189 23 181 25 Z" fill={c.coral400} />

      {/* 近丘 */}
      <path d="M0 116 Q70 98 150 118 Q240 100 360 114 V160 H0 Z" fill={c.leaf300} />
      <path d="M0 136 Q100 120 200 136 Q290 124 360 134 V160 H0 Z" fill={c.leaf500} />

      {/* 小徑：從前景蜿蜒到山腳 */}
      <path
        d="M150 160 Q140 146 170 140 Q206 134 188 124 Q176 118 186 108"
        stroke={c.sand100}
        strokeWidth="7"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M186 104 Q190 92 184 82 Q178 72 182 62" stroke={c.white} strokeWidth="2" fill="none" strokeDasharray="3 5" strokeLinecap="round" opacity="0.8" />

      <Pine x={112} y={124} s={0.9} />
      <Pine x={126} y={126} s={0.7} />
      <Pine x={254} y={122} s={0.85} />
      <Pine x={268} y={124} s={1} />
      <Pine x={300} y={118} s={0.7} />
      <Sparkle x={212} y={24} s={0.9} />
    </>
  );
}
