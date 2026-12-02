import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Cloud, Sparkle, c } from "./parts";

export type EmptyKind = "chat" | "journal" | "tasks" | "notifications" | "rooms" | "photos";

/** 空白狀態插畫（純 SVG，viewBox 240×180）。 */
export function EmptyArt({ kind, className }: { kind: EmptyKind; className?: string }) {
  const Scene = SCENES[kind] ?? ChatScene;
  return (
    <svg viewBox="0 0 240 180" aria-hidden data-kind={kind} className={cn("mx-auto block h-auto w-48 max-w-full", className)}>
      <Scene />
    </svg>
  );
}

const SCENES: Record<EmptyKind, () => ReactNode> = {
  chat: ChatScene,
  journal: JournalScene,
  tasks: TasksScene,
  notifications: NotificationsScene,
  rooms: RoomsScene,
  photos: PhotosScene,
};

/** 柔和底圓＋地面陰影 */
function Backdrop({ fill = c.sea50, shadow = true }: { fill?: string; shadow?: boolean }) {
  return (
    <>
      <path d="M120 14 C176 14 212 46 212 92 C212 140 172 166 120 166 C66 166 28 140 28 92 C28 46 64 14 120 14 Z" fill={fill} />
      {shadow && <ellipse cx="120" cy="156" rx="70" ry="6" fill={c.ink900} opacity="0.06" />}
    </>
  );
}

function SmallBoat({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <line x1="0" y1="-4" x2="0" y2="-34" stroke={c.ink700} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M2 -32 Q20 -18 17 -8 H2 Z" fill={c.white} stroke={c.sea300} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M-2 -24 Q-13 -14 -11 -8 H-2 Z" fill={c.sea200} />
      <path d="M0 -34 l8 3 l-8 3 Z" fill={c.coral400} />
      <path d="M-20 -6 H21 Q18 6 8 7 H-10 Q-18 5 -20 -6 Z" fill={c.sea500} />
      <circle cx="-7" cy="0" r="1.5" fill={c.white} />
      <circle cx="1" cy="0" r="1.5" fill={c.white} />
      <circle cx="9" cy="0" r="1.5" fill={c.white} />
    </g>
  );
}

function Waves({ y, fill = c.sea200 }: { y: number; fill?: string }) {
  return <path d={`M44 ${y} Q58 ${y - 6} 72 ${y} T100 ${y} T128 ${y} T156 ${y} T184 ${y} T200 ${y} Q200 ${y + 10} 190 ${y + 12} H54 Q44 ${y + 10} 44 ${y} Z`} fill={fill} />;
}

/* chat：對話泡泡與小船 */
function ChatScene() {
  return (
    <>
      <Backdrop shadow={false} />
      {/* 左泡泡 */}
      <path d="M48 40 H128 Q140 40 140 52 V78 Q140 90 128 90 H76 L62 102 L64 90 H48 Q36 90 36 78 V52 Q36 40 48 40 Z" fill={c.white} />
      <circle cx="68" cy="65" r="5" fill={c.sea300} />
      <circle cx="88" cy="65" r="5" fill={c.sea300} />
      <circle cx="108" cy="65" r="5" fill={c.sea300} />
      {/* 右泡泡 */}
      <path d="M136 72 H192 Q204 72 204 84 V100 Q204 112 192 112 H188 L190 124 L176 112 H136 Q124 112 124 100 V84 Q124 72 136 72 Z" fill={c.sea400} />
      <path d="M152 92 a5 5 0 0 1 8 -4 a5 5 0 0 1 8 4 q0 6 -8 11 q-8 -5 -8 -11 Z" fill={c.white} />
      <Waves y={142} />
      <SmallBoat x={84} y={142} s={0.95} />
      <Sparkle x={196} y={42} s={1.1} />
      <Sparkle x={30} y={118} s={0.7} fill={c.sea300} />
    </>
  );
}

/* journal：打開的筆記本與筆 */
function JournalScene() {
  return (
    <>
      <Backdrop fill={c.sand100} />
      <g transform="translate(120 96)">
        <path d="M-80 34 Q-40 26 0 34 Q40 26 80 34 V42 Q40 34 0 42 Q-40 34 -80 42 Z" fill={c.sea500} />
        <path d="M0 34 Q-36 22 -74 30 V-40 Q-36 -48 0 -36 Z" fill={c.white} />
        <path d="M0 34 Q36 22 74 30 V-40 Q36 -48 0 -36 Z" fill={c.sand50} />
        <path d="M0 -36 V34" stroke={c.sand300} strokeWidth="2" />
        <g stroke={c.sea200} strokeWidth="2" strokeLinecap="round" fill="none">
          <path d="M-62 -24 Q-36 -30 -12 -24" />
          <path d="M-62 -10 Q-36 -16 -12 -10" />
          <path d="M-62 4 Q-36 -2 -12 4" />
          <path d="M-62 18 Q-40 13 -24 17" />
          <path d="M12 -24 Q36 -30 62 -24" />
          <path d="M12 -10 Q36 -16 62 -10" />
        </g>
        {/* 頁面小插圖：葉子 */}
        <path d="M30 14 C30 2 42 -2 50 0 C50 10 42 16 30 14 Z" fill={c.leaf300} />
        <path d="M30 14 L44 2" stroke={c.leaf600} strokeWidth="1.5" strokeLinecap="round" />
        {/* 筆 */}
        <g transform="translate(58 -8) rotate(35)">
          <rect x="-4" y="-46" width="8" height="40" rx="3" fill={c.sun400} />
          <rect x="-4" y="-50" width="8" height="6" rx="3" fill={c.coral400} />
          <path d="M-4 -6 L0 4 L4 -6 Z" fill={c.sand300} />
          <path d="M-1.4 0.6 L0 4 L1.4 0.6 Z" fill={c.ink700} />
        </g>
      </g>
      <Sparkle x={44} y={38} s={1} />
      <Sparkle x={200} y={150} s={0.7} fill={c.coral400} />
    </>
  );
}

/* tasks：清單與勾勾 */
function TasksScene() {
  const rows = [
    { y: 62, done: true, w: 56 },
    { y: 90, done: true, w: 44 },
    { y: 118, done: false, w: 52 },
  ];
  return (
    <>
      <Backdrop fill={c.leaf50} />
      <g transform="rotate(-3 120 96)">
        <rect x="66" y="28" width="108" height="128" rx="12" fill={c.white} />
        <rect x="98" y="20" width="44" height="16" rx="6" fill={c.sea500} />
        <circle cx="120" cy="24" r="3" fill={c.white} />
        {rows.map((r) => (
          <g key={r.y}>
            {r.done ? (
              <>
                <circle cx="88" cy={r.y} r="9" fill={c.leaf500} />
                <path d={`M83.5 ${r.y} l3 3.2 l6 -6.4`} stroke={c.white} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </>
            ) : (
              <circle cx="88" cy={r.y} r="8" fill="none" stroke={c.sea300} strokeWidth="2.4" strokeDasharray="4 3" />
            )}
            <rect x="104" y={r.y - 3.5} width={r.w} height="7" rx="3.5" fill={r.done ? c.leaf100 : c.sea100} />
          </g>
        ))}
      </g>
      {/* 小鉛筆 */}
      <g transform="translate(184 122) rotate(-35)">
        <rect x="-4" y="-34" width="8" height="30" rx="3" fill={c.coral400} />
        <path d="M-4 -4 L0 6 L4 -4 Z" fill={c.sand300} />
        <path d="M-1.4 2.6 L0 6 L1.4 2.6 Z" fill={c.ink700} />
      </g>
      <Sparkle x={52} y={50} s={1.1} />
      <Sparkle x={196} y={48} s={0.8} fill={c.leaf500} />
    </>
  );
}

/* notifications：安靜的鈴鐺與月亮 */
function NotificationsScene() {
  return (
    <>
      <path d="M120 14 C176 14 212 46 212 92 C212 140 172 166 120 166 C66 166 28 140 28 92 C28 46 64 14 120 14 Z" fill={c.sea100} />
      {/* 月亮 */}
      <path d="M188 26 a18 18 0 1 0 16 27 a14 14 0 1 1 -16 -27 Z" fill={c.sun100} />
      <Sparkle x={60} y={42} s={1} fill={c.white} />
      <Sparkle x={82} y={28} s={0.6} fill={c.white} />
      <Sparkle x={200} y={100} s={0.7} fill={c.white} />
      <Cloud x={70} y={136} s={0.9} />
      {/* 鈴鐺（安靜、微微傾斜） */}
      <g transform="translate(122 104) rotate(-8)">
        <rect x="-4" y="-58" width="8" height="10" rx="4" fill={c.sun700} opacity="0.6" />
        <path d="M0 -50 C-22 -50 -30 -32 -30 -14 V2 L-38 12 H38 L30 2 V-14 C30 -32 22 -50 0 -50 Z" fill={c.sun400} />
        <path d="M0 -50 C14 -50 24 -40 28 -24 V2 L36 12 H22 L18 2 V-18 C18 -34 12 -46 0 -50 Z" fill={c.sun700} opacity="0.18" />
        <path d="M-18 -26 Q-16 -38 -8 -42" stroke={c.white} strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.7" />
        <rect x="-40" y="10" width="80" height="7" rx="3.5" fill={c.sun700} opacity="0.35" />
        <circle cx="0" cy="22" r="7" fill={c.sun700} opacity="0.55" />
      </g>
      {/* 睡眠點點 */}
      <circle cx="166" cy="76" r="3" fill={c.white} />
      <circle cx="176" cy="66" r="4" fill={c.white} />
      <circle cx="188" cy="54" r="5" fill={c.white} />
    </>
  );
}

/* rooms：碼頭與空船 */
function RoomsScene() {
  return (
    <>
      <Backdrop shadow={false} />
      <Cloud x={164} y={46} s={0.8} />
      <Sparkle x={70} y={42} s={1} />
      {/* 水 */}
      <path d="M28 112 H212 Q212 140 190 156 Q160 168 120 166 Q72 166 46 148 Q30 132 28 112 Z" fill={c.sea200} />
      <g fill="none" stroke={c.white} strokeWidth="2" strokeLinecap="round" opacity="0.9">
        <path d="M60 134 q6 -4 12 0 t12 0" />
        <path d="M150 146 q6 -4 12 0 t12 0" />
      </g>
      {/* 碼頭 */}
      <rect x="36" y="100" width="76" height="8" rx="3" fill={c.sand300} />
      <g fill={c.sun700} opacity="0.55">
        <rect x="44" y="100" width="6" height="34" rx="2" />
        <rect x="74" y="100" width="6" height="30" rx="2" />
        <rect x="102" y="96" width="7" height="38" rx="2.5" />
      </g>
      <rect x="101" y="92" width="9" height="6" rx="3" fill={c.sun700} opacity="0.75" />
      {/* 繩子 */}
      <path d="M106 98 Q122 112 134 112" stroke={c.sand300} strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* 空船（無帆） */}
      <g transform="translate(160 114)">
        <path d="M-30 -8 H32 Q28 8 12 10 H-16 Q-28 8 -30 -8 Z" fill={c.sea500} />
        <path d="M-30 -8 H32 Q31.5 -4 30 -1 H-28 Q-29.5 -4 -30 -8 Z" fill={c.sea700} />
        <rect x="-18" y="-14" width="8" height="6" rx="2" fill={c.sand300} />
        <rect x="10" y="-14" width="8" height="6" rx="2" fill={c.sand300} />
        <circle cx="-30" cy="-8" r="2" fill={c.sea700} />
      </g>
      <path d="M130 126 q10 4 20 0 q10 -4 20 0 q10 4 20 0" stroke={c.sea300} strokeWidth="2" fill="none" strokeLinecap="round" />
    </>
  );
}

/* photos：相框與山 */
function PhotosScene() {
  return (
    <>
      <Backdrop fill={c.sand100} />
      {/* 後面的相框 */}
      <g transform="rotate(8 150 82)">
        <rect x="104" y="38" width="88" height="88" rx="8" fill={c.white} />
        <rect x="112" y="46" width="72" height="56" rx="4" fill={c.coral100} />
        <circle cx="148" cy="74" r="12" fill={c.coral400} opacity="0.6" />
      </g>
      {/* 前面的相框 */}
      <g transform="rotate(-6 100 96)">
        <rect x="48" y="44" width="104" height="104" rx="10" fill={c.white} />
        <rect x="57" y="53" width="86" height="68" rx="5" fill={c.sea100} />
        <circle cx="122" cy="70" r="7" fill={c.sun400} />
        <path d="M57 108 L84 78 Q88 74 92 78 L112 100 L122 90 Q126 86 130 90 L143 104 V116 Q143 121 138 121 H62 Q57 121 57 116 Z" fill={c.sea400} />
        <path d="M80 82 L84 78 Q88 74 92 78 L96 82 L90 86 L86 82 Z" fill={c.white} />
        <path d="M57 112 Q90 100 143 112 V116 Q143 121 138 121 H62 Q57 121 57 116 Z" fill={c.leaf500} />
        <rect x="72" y="131" width="56" height="5" rx="2.5" fill={c.sand200} />
      </g>
      {/* 小相機 */}
      <g transform="translate(184 140)">
        <rect x="-18" y="-12" width="36" height="24" rx="6" fill={c.sea600} />
        <rect x="-8" y="-17" width="14" height="6" rx="2.5" fill={c.sea600} />
        <circle cx="0" cy="0" r="8" fill={c.white} />
        <circle cx="0" cy="0" r="4.5" fill={c.sea300} />
        <circle cx="11" cy="-6" r="1.8" fill={c.sun400} />
      </g>
      <Sparkle x={42} y={40} s={1} />
      <Sparkle x={204} y={30} s={0.8} fill={c.coral400} />
    </>
  );
}
