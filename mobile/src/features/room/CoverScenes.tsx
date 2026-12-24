/**
 * 房間封面的插畫場景（網頁 src/components/art/CoverArt.tsx 的原生版，再加上天空漸層、光線、更多小東西）。
 *
 * 座標：x 0–360、y -120–160。寬的地方（房間頂部、建房封面格）看 y 0–160 那一條；
 * 方的地方（旅程牆拍立得、介紹頁）以每個場景的主角為中心裁一塊 220×220（y -60–160），
 * 所以主角附近的天空（y -60–0）也有東西（雲、鳥、燈、書架…），不會只剩一片空。
 * 外面那層 View 量到尺寸才畫（裁切要看長寬比）。
 */
import { memo, useState, type ReactNode } from "react";
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import type { CoverKey } from "@paipai/core/types";
import { palette as c } from "@/theme";

const W = 360;
const TOP = -120;
const BOTTOM = 160;

type SceneDef = { focusX: number; base: string; Scene: () => ReactNode };

/** 依容器長寬比決定 viewBox */
export function viewBoxFor(def: SceneDef, aspect: number): string {
  if (aspect >= 1.7) return `0 0 ${W} 160`;
  let h = 220;
  let w = h * aspect;
  if (w > W) {
    w = W;
    h = w / aspect;
  }
  if (h > BOTTOM - TOP) {
    h = BOTTOM - TOP;
    w = h * aspect;
  }
  const x = Math.min(W - w, Math.max(0, def.focusX - w / 2));
  return `${x.toFixed(1)} ${(BOTTOM - h).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`;
}

export const CoverScene = memo(function CoverScene({ cover, style }: { cover: CoverKey; style?: StyleProp<ViewStyle> }) {
  const def = SCENES[cover] ?? SCENES.boat;
  const [aspect, setAspect] = useState<number | null>(null);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      const a = Math.round((width / height) * 100) / 100;
      setAspect((prev) => (prev === a ? prev : a));
    }
  };
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: def.base }, style]} onLayout={onLayout} pointerEvents="none">
      {aspect !== null && (
        <Svg width="100%" height="100%" viewBox={viewBoxFor(def, aspect)} preserveAspectRatio="xMidYMid slice">
          <def.Scene />
        </Svg>
      )}
    </View>
  );
});

/* ───────────────────────── 小零件 ───────────────────────── */

function Cloud({ x, y, s = 1, opacity = 0.96 }: { x: number; y: number; s?: number; opacity?: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`} opacity={opacity}>
      <Path d="M-26 0 a9 9 0 0 1 6 -14 a12 12 0 0 1 22 -6 a10 10 0 0 1 18 6 a8 8 0 0 1 6 14 Z" fill={c.white} />
      <Path d="M-24 0 h48 a8 8 0 0 0 -2 -5 h-44 a8 8 0 0 0 -2 5 Z" fill={c.sea100} opacity={0.7} />
    </G>
  );
}

function Sun({ x, y, r = 12, id = "sunGlow" }: { x: number; y: number; r?: number; id?: string }) {
  return (
    <G>
      <Defs>
        <RadialGradient id={id} cx={x} cy={y} r={r * 4} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={c.sun100} stopOpacity="0.95" />
          <Stop offset="0.45" stopColor={c.sun100} stopOpacity="0.45" />
          <Stop offset="1" stopColor={c.sun100} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Circle cx={x} cy={y} r={r * 4} fill={`url(#${id})`} />
      <Circle cx={x} cy={y} r={r * 1.35} fill={c.sun100} />
      <Circle cx={x} cy={y} r={r} fill={c.sun400} />
      <Circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.35} fill={c.white} opacity={0.45} />
    </G>
  );
}

function Gull({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return <Path transform={`translate(${x} ${y}) scale(${s})`} d="M-8 0 q4 -5 8 0 q4 -5 8 0" fill="none" stroke={c.ink500} strokeWidth={1.6 / s} strokeLinecap="round" strokeLinejoin="round" />;
}

function Plant({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Path d="M0 -20 C-14 -26 -20 -40 -16 -50 C-6 -44 -2 -32 0 -20 Z" fill={c.leaf500} />
      <Path d="M0 -20 C12 -28 22 -36 20 -48 C8 -44 2 -34 0 -20 Z" fill={c.leaf300} />
      <Path d="M0 -20 C-2 -34 2 -48 8 -56 C12 -44 6 -30 0 -20 Z" fill={c.leaf600} />
      <Path d="M-11 -20 H11 L8 0 H-8 Z" fill={c.coral400} />
      <Rect x="-12.5" y="-22" width="25" height="5" rx="2.5" fill={c.coral700} opacity={0.35} />
    </G>
  );
}

function Tree({ x, y, s = 1, light }: { x: number; y: number; s?: number; light?: boolean }) {
  const main = light ? c.leaf300 : c.leaf500;
  const shade = light ? c.leaf500 : c.leaf600;
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Rect x="-2.5" y="-18" width="5" height="18" rx="2" fill={c.sun700} opacity={0.7} />
      <Circle cx="0" cy="-30" r="16" fill={main} />
      <Path d="M-14 -24 a16 16 0 0 0 28 0 a14 10 0 0 1 -28 0 Z" fill={shade} opacity={0.6} />
      <Circle cx="-5" cy="-36" r="4" fill={c.white} opacity={0.25} />
    </G>
  );
}

function Pine({ x, y, s = 1, tone = c.leaf600 }: { x: number; y: number; s?: number; tone?: string }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Rect x="-1.5" y="-5" width="3" height="5" fill={c.sun700} opacity={0.7} />
      <Path d="M0 -30 L9 -14 H5 L11 -4 H-11 L-5 -14 H-9 Z" fill={tone} strokeLinejoin="round" stroke={tone} strokeWidth="1.5" />
    </G>
  );
}

function Sparkle({ x, y, s = 1, fill = c.sun400 }: { x: number; y: number; s?: number; fill?: string }) {
  return <Path transform={`translate(${x} ${y}) scale(${s})`} d="M0 -5 Q1 -1 5 0 Q1 1 0 5 Q-1 1 -5 0 Q-1 -1 0 -5 Z" fill={fill} />;
}

/** 天空：從上到下的漸層（填滿整個座標範圍） */
function Sky({ id, top, bottom, mid }: { id: string; top: string; bottom: string; mid: string }) {
  return (
    <>
      <Defs>
        <LinearGradient id={id} x1="0" y1={TOP} x2="0" y2="120" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={top} />
          <Stop offset="0.6" stopColor={mid} />
          <Stop offset="1" stopColor={bottom} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y={TOP} width={W} height={BOTTOM - TOP} fill={`url(#${id})`} />
    </>
  );
}

/** 一串小燈泡（室內場景上方） */
function FairyLights({ x1, x2, y, sag = 14 }: { x1: number; x2: number; y: number; sag?: number }) {
  const n = 9;
  const pts = Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n;
    return { x: x1 + (x2 - x1) * t, y: y + Math.sin(Math.PI * t) * sag };
  });
  const colors = [c.sun400, c.coral400, c.sea400, c.leaf500];
  return (
    <G>
      <Path d={`M${x1} ${y} Q${(x1 + x2) / 2} ${y + sag * 2} ${x2} ${y}`} stroke={c.ink300} strokeWidth="1.2" fill="none" />
      {pts.map((p, i) => (
        <G key={i}>
          <Circle cx={p.x} cy={p.y + 4} r="5.5" fill={colors[i % 4]} opacity={0.22} />
          <Ellipse cx={p.x} cy={p.y + 4} rx="2.4" ry="3.2" fill={colors[i % 4]} />
        </G>
      ))}
    </G>
  );
}

/* ───────────────────────── boat：海上帆船、燈塔、海鷗、陽光倒影 ───────────────────────── */
function BoatScene() {
  return (
    <>
      <Sky id="boatSky" top={c.sea300} mid={c.sea100} bottom={c.sun100} />
      <Sun x={248} y={36} r={13} id="boatSun" />
      <Cloud x={120} y={-34} s={1.1} />
      <Cloud x={262} y={-70} s={0.8} opacity={0.85} />
      <Cloud x={118} y={44} s={0.9} />
      <Cloud x={330} y={60} s={0.6} />
      <Gull x={150} y={-4} />
      <Gull x={166} y={-12} s={0.75} />
      <Gull x={214} y={66} s={0.9} />

      {/* 遠方小島＋燈塔 */}
      <Path d="M248 108 Q262 86 290 84 Q318 84 336 108 Z" fill={c.leaf300} />
      <Path d="M270 108 Q284 94 300 94 Q316 96 326 108 Z" fill={c.leaf500} />
      <Path d="M292 56 H308 L311 98 H289 Z" fill={c.white} />
      <Path d="M291.2 70 H308.8 L309.5 80 H290.5 Z" fill={c.coral400} />
      <Path d="M290 88 H310 L310.6 96 H289.4 Z" fill={c.coral400} />
      <Rect x="290" y="48" width="20" height="9" rx="2" fill={c.sun100} stroke={c.sea600} strokeWidth="1.5" />
      <Path d="M288 49 Q300 36 312 49 Z" fill={c.sea600} />
      <Path d="M310 51 L346 42 V62 Z" fill={c.sun100} opacity={0.85} />
      <Circle cx="300" cy="52.5" r="2.4" fill={c.sun400} />
      <Path d="M20 106 Q40 98 64 106 Z" fill={c.sea300} opacity={0.6} />

      {/* 海：漸層＋三層浪 */}
      <Defs>
        <LinearGradient id="boatSea" x1="0" y1="104" x2="0" y2="160" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={c.sea300} />
          <Stop offset="1" stopColor={c.sea500} />
        </LinearGradient>
      </Defs>
      <Path d="M0 104 H360 V160 H0 Z" fill="url(#boatSea)" />
      {/* 太陽倒影 */}
      <G stroke={c.sun100} strokeLinecap="round" opacity={0.9}>
        <Line x1="232" y1="110" x2="264" y2="110" strokeWidth="2.5" />
        <Line x1="238" y1="117" x2="258" y2="117" strokeWidth="2" />
        <Line x1="242" y1="124" x2="254" y2="124" strokeWidth="1.6" />
      </G>
      <Path d="M0 122 Q30 116 60 122 T120 122 T180 122 T240 122 T300 122 T360 122 V160 H0 Z" fill={c.sea400} opacity={0.75} />
      <Path d="M0 142 Q30 136 60 142 T120 142 T180 142 T240 142 T300 142 T360 142 V160 H0 Z" fill={c.sea600} opacity={0.55} />

      {/* 帆船 */}
      <G transform="translate(176 118)">
        <Path d="M-40 6 Q0 14 40 6" stroke={c.white} strokeWidth="2.4" fill="none" strokeLinecap="round" opacity={0.85} />
        <Line x1="0" y1="-6" x2="0" y2="-74" stroke={c.ink700} strokeWidth="2.4" strokeLinecap="round" />
        <Path d="M2.5 -70 Q36 -42 32 -12 H2.5 Z" fill={c.white} />
        <Path d="M2.5 -70 Q20 -50 22 -12 H32 Q36 -42 2.5 -70 Z" fill={c.sea100} />
        <Path d="M2.5 -40 Q22 -38 30 -26" stroke={c.sun400} strokeWidth="5" fill="none" strokeLinecap="round" opacity={0.85} />
        <Path d="M-2.5 -56 Q-26 -32 -22 -12 H-2.5 Z" fill={c.sun100} />
        <Path d="M0 -74 l14 4 l-14 4 Z" fill={c.coral400} />
        <Path d="M-36 -8 H38 Q34 6 17 8 H-19 Q-32 6 -36 -8 Z" fill={c.sea600} />
        <Path d="M-36 -8 H38 Q37.5 -3 36 0 H-34 Q-35.5 -3 -36 -8 Z" fill={c.sea700} />
        <Circle cx="-12" cy="0" r="2.2" fill={c.white} />
        <Circle cx="0" cy="0" r="2.2" fill={c.white} />
        <Circle cx="12" cy="0" r="2.2" fill={c.white} />
      </G>

      <G fill="none" stroke={c.white} strokeWidth="2" strokeLinecap="round" opacity={0.85}>
        <Path d="M34 132 q6 -4 12 0 t12 0" />
        <Path d="M232 138 q6 -4 12 0 t12 0" />
        <Path d="M318 128 q5 -3 10 0" />
        <Path d="M90 112 q5 -3 10 0" />
        <Path d="M120 150 q6 -4 12 0" />
      </G>
    </>
  );
}

/* ───────────────────────── book：窗邊書桌、打開的書、書架、小燈泡、檯燈 ───────────────────────── */
function BookScene() {
  const spines = [c.sea500, c.coral400, c.sun400, c.leaf500, c.sea300, c.coral700, c.leaf300, c.sea600];
  return (
    <>
      <Sky id="bookWall" top={c.sun100} mid="#fff9e6" bottom={c.sand100} />
      {/* 牆上細條紋 */}
      <G opacity={0.35}>
        {Array.from({ length: 19 }, (_, i) => (
          <Rect key={i} x={i * 20} y={TOP} width="8" height={236} fill={c.white} />
        ))}
      </G>
      <FairyLights x1={70} x2={300} y={-112} sag={10} />

      {/* 書架 */}
      <G transform="translate(132 -40)">
        <Rect x="-4" y="30" width="148" height="6" rx="2" fill={c.sand300} />
        {spines.map((col, i) => (
          <Rect key={i} x={i * 13} y={i % 3 === 0 ? 2 : 6} width="11" height={i % 3 === 0 ? 28 : 24} rx="2" fill={col} />
        ))}
        <G transform="translate(112 30) rotate(-18)">
          <Rect x="0" y="-24" width="11" height="24" rx="2" fill={c.sea400} />
        </G>
        <Circle cx="132" cy="18" r="8" fill={c.leaf300} />
        <Rect x="126" y="20" width="12" height="10" rx="2" fill={c.coral400} />
      </G>

      {/* 窗 */}
      <Rect x="34" y="20" width="96" height="78" rx="10" fill={c.white} />
      <Rect x="40" y="26" width="84" height="66" rx="6" fill={c.sea100} />
      <Circle cx="104" cy="44" r="9" fill={c.sun400} opacity={0.8} />
      <Cloud x={70} y={52} s={0.55} />
      <Path d="M40 80 Q62 66 86 76 Q104 68 124 78 V92 H40 Z" fill={c.leaf300} />
      <Rect x="80" y="26" width="4" height="66" fill={c.white} />
      <Rect x="40" y="57" width="84" height="4" fill={c.white} />
      <Rect x="28" y="96" width="108" height="6" rx="3" fill={c.sand300} />
      <Path d="M124 26 L250 116 H170 L124 92 Z" fill={c.white} opacity={0.4} />

      {/* 掛畫 */}
      <Rect x="232" y="44" width="30" height="24" rx="4" fill={c.white} />
      <Path d="M236 64 L244 54 L250 60 L254 56 L258 64 Z" fill={c.sea300} />

      {/* 桌子 */}
      <Rect x="0" y="116" width="360" height="44" fill={c.sand200} />
      <Rect x="0" y="114" width="360" height="6" rx="3" fill={c.sand300} />
      <Plant x={60} y={116} s={0.9} />

      {/* 打開的書 */}
      <G transform="translate(186 116)">
        <Ellipse cx="0" cy="4" rx="64" ry="4" fill={c.sand300} opacity={0.8} />
        <Path d="M-58 -2 Q-30 -8 0 -2 Q30 -8 58 -2 V4 H-58 Z" fill={c.coral700} />
        <Path d="M0 -4 Q-24 -14 -54 -8 L-54 -38 Q-24 -44 0 -34 Z" fill={c.white} />
        <Path d="M0 -4 Q24 -14 54 -8 L54 -38 Q24 -44 0 -34 Z" fill={c.sand50} />
        <Path d="M0 -34 V-4" stroke={c.sand300} strokeWidth="1.5" />
        <G stroke={c.ink300} strokeWidth="1.6" strokeLinecap="round" fill="none">
          <Path d="M-44 -31 Q-26 -35 -10 -30" />
          <Path d="M-44 -25 Q-26 -29 -10 -24" />
          <Path d="M-44 -19 Q-30 -22 -18 -18" />
          <Path d="M10 -30 Q26 -35 44 -31" />
          <Path d="M10 -24 Q26 -29 44 -25" />
          <Path d="M10 -18 Q24 -22 36 -19" />
        </G>
        <Path d="M6 -6 V8 l3 -3 l3 3 V-8" fill={c.coral400} />
        <Sparkle x={-30} y={-52} s={1.1} />
        <Sparkle x={36} y={-56} s={0.8} />
      </G>

      {/* 馬克杯 */}
      <G transform="translate(110 116)">
        <Rect x="-10" y="-20" width="20" height="20" rx="4" fill={c.sea400} />
        <Path d="M10 -15 a5 5 0 0 1 0 10" fill="none" stroke={c.sea400} strokeWidth="3" />
        <Path d="M-3 -26 q3 -4 0 -8 M3 -26 q3 -4 0 -8" stroke={c.white} strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </G>

      {/* 檯燈 */}
      <G transform="translate(310 116)">
        <Path d="M-30 -50 L-66 0 H-4 Z" fill={c.sun100} opacity={0.75} />
        <Rect x="-14" y="-5" width="28" height="5" rx="2.5" fill={c.ink700} />
        <Path d="M0 -5 L8 -40 L-20 -62" stroke={c.ink700} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M-12 -70 L-38 -54 Q-36 -46 -28 -44 L-6 -60 Z" fill={c.sun400} />
        <Circle cx="8" cy="-40" r="3" fill={c.ink700} />
      </G>
    </>
  );
}

/* ───────────────────────── run：晨光公園跑道、樹、熱氣球、奔跑剪影 ───────────────────────── */
function RunScene() {
  return (
    <>
      <Sky id="runSky" top={c.sea200} mid={c.sea50} bottom={c.sun100} />
      <Sun x={262} y={34} r={13} id="runSun" />
      <Cloud x={96} y={40} s={0.8} />
      <Cloud x={196} y={-26} s={1} />
      <Cloud x={84} y={-70} s={0.7} opacity={0.85} />
      {/* 熱氣球 */}
      <G transform="translate(118 -34)">
        <Path d="M0 -26 C-16 -26 -20 -8 -12 4 L-5 12 H5 L12 4 C20 -8 16 -26 0 -26 Z" fill={c.coral400} />
        <Path d="M0 -26 C-6 -26 -8 -8 -5 4 L-2 12 H2 L5 4 C8 -8 6 -26 0 -26 Z" fill={c.sun400} />
        <Path d="M-5 12 L-4 18 M5 12 L4 18" stroke={c.ink500} strokeWidth="1" />
        <Rect x="-5" y="18" width="10" height="7" rx="2" fill={c.sun700} opacity={0.8} />
      </G>
      <Gull x={300} y={-30} />
      <Gull x={316} y={-38} s={0.7} />

      <Path d="M0 96 Q60 70 130 88 Q200 64 270 86 Q320 74 360 84 V160 H0 Z" fill={c.leaf100} />
      <Path d="M0 108 Q90 92 180 104 Q270 92 360 104 V160 H0 Z" fill={c.leaf300} />

      <Tree x={36} y={108} s={0.9} />
      <Tree x={62} y={106} s={0.65} light />
      <Tree x={318} y={106} s={1} />
      <Tree x={292} y={106} s={0.6} light />
      <Pine x={250} y={102} s={0.7} />
      <Pine x={96} y={104} s={0.6} tone={c.leaf500} />

      {/* 跑道 */}
      <Path d="M0 118 Q180 102 360 118 V160 H0 Z" fill={c.coral400} />
      <Path d="M0 118 Q180 102 360 118" stroke={c.white} strokeWidth="2.5" fill="none" />
      <Path d="M0 136 Q180 120 360 136" stroke={c.white} strokeWidth="1.6" fill="none" strokeDasharray="10 8" opacity={0.8} />
      <Path d="M0 154 Q180 138 360 154" stroke={c.white} strokeWidth="1.6" fill="none" opacity={0.8} />
      <Path d="M0 160 V154 Q180 138 360 154 V160 Z" fill={c.leaf500} />
      {/* 終點線旗子 */}
      <G transform="translate(236 110)">
        <Line x1="0" y1="0" x2="0" y2="-30" stroke={c.ink700} strokeWidth="2" strokeLinecap="round" />
        <Path d="M1 -30 H16 V-20 H1 Z" fill={c.white} />
        <Path d="M1 -30 H6 V-25 H1 Z M11 -30 H16 V-25 H11 Z M6 -25 H11 V-20 H6 Z" fill={c.ink700} />
      </G>

      {/* 奔跑的人（剪影） */}
      <G transform="translate(176 116)" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <Ellipse cx="0" cy="2" rx="18" ry="3" fill={c.coral700} stroke="none" opacity={0.35} />
        <Path d="M2 -49 L-7 -41 L-15 -45" stroke={c.sea500} strokeWidth="4.6" />
        <Path d="M-3 -31 L-9 -17 L-21 -11" stroke={c.sea500} strokeWidth="5.4" />
        <Path d="M-22.5 -11.5 L-16.5 -5" stroke={c.sun400} strokeWidth="5" />
        <Path d="M3 -49 L-3 -31" stroke={c.sea700} strokeWidth="9" />
        <Path d="M-3 -31 L10 -23 L7 -9" stroke={c.sea700} strokeWidth="5.6" />
        <Path d="M5 -8.5 L13.5 -7.5" stroke={c.sun400} strokeWidth="5" />
        <Path d="M3 -48 L11 -40 L18 -47" stroke={c.sea700} strokeWidth="4.8" />
        <Circle cx="7" cy="-58.5" r="5.8" fill={c.sea700} stroke="none" />
      </G>
      <G stroke={c.white} strokeWidth="2" strokeLinecap="round" opacity={0.9}>
        <Path d="M132 76 H148" />
        <Path d="M126 86 H144" />
        <Path d="M136 96 H150" />
      </G>
    </>
  );
}

/* ───────────────────────── code：夜裡的書桌、筆電發光、便利貼、吊燈、窗外星星 ───────────────────────── */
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
      <Sky id="codeWall" top="#dfe9f7" mid={c.sea50} bottom={c.sea50} />
      {/* 窗：夜空＋月亮＋星星 */}
      <G transform="translate(250 -96)">
        <Rect x="0" y="0" width="92" height="96" rx="10" fill={c.white} />
        <Rect x="6" y="6" width="80" height="84" rx="6" fill={c.sea900} />
        <Circle cx="62" cy="28" r="10" fill={c.sun100} />
        <Circle cx="66" cy="25" r="9" fill={c.sea900} />
        {[
          [20, 20],
          [36, 44],
          [16, 64],
          [54, 60],
          [74, 74],
        ].map(([x, y], i) => (
          <Sparkle key={i} x={x} y={y} s={0.55} fill={c.white} />
        ))}
        <Rect x="44" y="6" width="4" height="84" fill={c.white} />
      </G>
      {/* 吊燈 */}
      <G transform="translate(180 -120)">
        <Line x1="0" y1="0" x2="0" y2="52" stroke={c.ink500} strokeWidth="1.5" />
        <Path d="M-18 70 Q-18 52 0 52 Q18 52 18 70 Z" fill={c.sun400} />
        <Path d="M-60 140 L-16 70 H16 L60 140 Z" fill={c.sun100} opacity={0.5} />
        <Ellipse cx="0" cy="71" rx="9" ry="3" fill={c.white} />
      </G>
      {/* 便利貼 */}
      <G transform="rotate(-6 54 46)">
        <Rect x="34" y="26" width="38" height="38" rx="4" fill={c.sun100} />
        <Rect x="34" y="26" width="38" height="8" rx="3" fill={c.sun400} opacity={0.6} />
        <Path d="M41 44 H64 M41 52 H58" stroke={c.sun700} strokeWidth="2" strokeLinecap="round" opacity={0.5} />
      </G>
      <G transform="rotate(5 84 72)">
        <Rect x="68" y="56" width="32" height="32" rx="4" fill={c.coral100} />
        <Path d="M74 68 l4 4 l8 -9" stroke={c.coral400} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M74 80 H92" stroke={c.coral400} strokeWidth="2" strokeLinecap="round" opacity={0.6} />
      </G>
      <G transform="rotate(-3 300 40)">
        <Rect x="284" y="24" width="32" height="32" rx="4" fill={c.leaf100} />
        <Path d="M290 36 H310 M290 44 H304" stroke={c.leaf600} strokeWidth="2" strokeLinecap="round" opacity={0.6} />
      </G>
      <G transform="rotate(4 110 -20)">
        <Rect x="94" y="-36" width="30" height="30" rx="4" fill={c.sea100} />
        <Path d="M100 -24 H118 M100 -16 H112" stroke={c.sea600} strokeWidth="2" strokeLinecap="round" opacity={0.6} />
      </G>

      {/* 桌子 */}
      <Rect x="0" y="120" width="360" height="40" fill={c.sand200} />
      <Rect x="0" y="118" width="360" height="6" rx="3" fill={c.sand300} />

      {/* 筆電 */}
      <G transform="translate(180 0)">
        <Defs>
          <RadialGradient id="codeGlow" cx="0" cy="70" r="110" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c.sea300} stopOpacity="0.45" />
            <Stop offset="1" stopColor={c.sea300} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx="0" cy="70" r="110" fill="url(#codeGlow)" />
        <Rect x="-70" y="28" width="140" height="88" rx="9" fill={c.ink700} />
        <Rect x="-63" y="35" width="126" height="74" rx="5" fill={c.ink900} />
        <Circle cx="-55" cy="42" r="2" fill={c.coral400} />
        <Circle cx="-48" cy="42" r="2" fill={c.sun400} />
        <Circle cx="-41" cy="42" r="2" fill={c.leaf500} />
        {lines.map(([indent, w, color], i) => {
          const y = 52 + i * 8;
          const x = -54 + indent;
          return <Rect key={i} x={i === 3 ? x + 32 : x} y={y} width={w} height="4" rx="2" fill={color} opacity={i === 3 ? 0.5 : 0.95} />;
        })}
        <Rect x="-16" y="100" width="7" height="4" rx="1" fill={c.white} opacity={0.85} />
        <Path d="M-82 116 H82 Q80 124 72 124 H-72 Q-80 124 -82 116 Z" fill={c.ink300} />
        <Rect x="-14" y="116" width="28" height="3" rx="1.5" fill={c.ink500} />
      </G>

      {/* 咖啡 */}
      <G transform="translate(290 122)">
        <Ellipse cx="0" cy="0" rx="20" ry="4" fill={c.sand300} />
        <Path d="M-13 -30 H13 L11 -4 Q10 0 6 0 H-6 Q-10 0 -11 -4 Z" fill={c.white} />
        <Path d="M-12.4 -22 H12.4 L11.8 -14 H-11.8 Z" fill={c.sea400} />
        <Path d="M13 -24 a7 7 0 0 1 0 14" fill="none" stroke={c.white} strokeWidth="4" />
        <Path d="M-4 -36 q4 -5 0 -10 M4 -36 q4 -5 0 -10" stroke={c.white} strokeWidth="2" fill="none" strokeLinecap="round" />
      </G>
      <Plant x={66} y={120} s={0.75} />
    </>
  );
}

/* ───────────────────────── pen：讀書角、書本堆、筆記本、時鐘、日曆、小燈泡 ───────────────────────── */
function PenScene() {
  return (
    <>
      <Sky id="penWall" top="#ffe9c2" mid={c.sun100} bottom={c.sand100} />
      <FairyLights x1={40} x2={330} y={-108} sag={12} />
      {/* 牆上的勾勾清單 */}
      <G transform="translate(112 -76) rotate(-4)">
        <Rect width="56" height="62" rx="6" fill={c.white} />
        <Rect width="56" height="10" rx="5" fill={c.sea400} />
        {[0, 1, 2].map((i) => (
          <G key={i} transform={`translate(8 ${20 + i * 13})`}>
            <Rect width="8" height="8" rx="2" fill={i < 2 ? c.leaf500 : c.sand200} />
            <Path d="M1.5 4 l2 2 l3 -4" stroke={c.white} strokeWidth="1.6" fill="none" strokeLinecap="round" opacity={i < 2 ? 1 : 0} />
            <Rect x="13" y="2" width={i === 1 ? 22 : 30} height="4" rx="2" fill={c.sand300} />
          </G>
        ))}
      </G>
      <Sparkle x={196} y={-50} s={1.2} />
      <Sparkle x={86} y={-20} s={0.8} fill={c.coral400} />

      {/* 時鐘 */}
      <G transform="translate(178 46)">
        <Circle r="22" fill={c.white} />
        <Circle r="22" fill="none" stroke={c.sea500} strokeWidth="4" />
        {[0, 90, 180, 270].map((a) => (
          <Rect key={a} x="-1" y="-17" width="2" height="4" rx="1" fill={c.ink300} transform={`rotate(${a})`} />
        ))}
        <Path d="M0 0 V-12 M0 0 L8 5" stroke={c.ink700} strokeWidth="2.4" strokeLinecap="round" />
        <Circle r="2.4" fill={c.coral400} />
      </G>
      {/* 日曆 */}
      <G transform="translate(250 26)">
        <Rect width="34" height="36" rx="5" fill={c.white} />
        <Rect width="34" height="10" rx="4" fill={c.coral400} />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Rect key={i} x={5 + (i % 3) * 9} y={15 + Math.floor(i / 3) * 9} width="6" height="5" rx="1.5" fill={c.sand300} />
        ))}
        <Rect x="23" y="24" width="6" height="5" rx="1.5" fill={c.leaf500} />
      </G>

      {/* 桌子 */}
      <Rect x="0" y="118" width="360" height="42" fill={c.sand200} />
      <Rect x="0" y="116" width="360" height="6" rx="3" fill={c.sand300} />

      {/* 書本堆 */}
      <G transform="translate(84 116)">
        <Rect x="-42" y="-14" width="84" height="14" rx="3" fill={c.sea500} />
        <Rect x="34" y="-12" width="6" height="10" rx="1" fill={c.white} opacity={0.9} />
        <Rect x="-36" y="-27" width="74" height="13" rx="3" fill={c.leaf500} />
        <Rect x="30" y="-25" width="6" height="9" rx="1" fill={c.white} opacity={0.9} />
        <Rect x="-40" y="-40" width="76" height="13" rx="3" fill={c.coral400} />
        <Rect x="28" y="-38" width="6" height="9" rx="1" fill={c.white} opacity={0.9} />
        <Rect x="-32" y="-52" width="60" height="12" rx="3" fill={c.sun400} />
        <Rect x="-20" y="-48" width="22" height="3" rx="1.5" fill={c.white} opacity={0.6} />
        <Path d="M-24 -40 V-30 l3 -3 l3 3 V-40" fill={c.sea700} />
        <Plant x={10} y={-52} s={0.5} />
      </G>

      {/* 筆記本與筆 */}
      <G transform="translate(190 118) rotate(-4)">
        <Rect x="-38" y="-30" width="76" height="30" rx="4" fill={c.white} />
        <Rect x="-38" y="-30" width="9" height="30" rx="3" fill={c.sea300} />
        <G stroke={c.sea200} strokeWidth="1.6" strokeLinecap="round" fill="none">
          <Path d="M-22 -22 H30 M-22 -15 H30 M-22 -8 H18" />
        </G>
        <Path d="M-20 -22 H6" stroke={c.ink500} strokeWidth="1.8" strokeLinecap="round" />
        <Path d="M-20 -15 H14" stroke={c.ink500} strokeWidth="1.8" strokeLinecap="round" />
        <G transform="translate(16 -26) rotate(28)">
          <Rect x="-3" y="-30" width="6" height="30" rx="2" fill={c.sun400} />
          <Rect x="-3" y="-34" width="6" height="5" rx="2" fill={c.coral400} />
          <Path d="M-3 0 L0 7 L3 0 Z" fill={c.sand300} />
          <Path d="M-1 4.5 L0 7 L1 4.5 Z" fill={c.ink700} />
        </G>
      </G>
      <G transform="translate(252 112) rotate(-12)">
        <Rect x="-14" y="-3.5" width="24" height="7" rx="3" fill={c.leaf300} />
        <Rect x="10" y="-3" width="6" height="6" rx="1.5" fill={c.leaf600} />
      </G>

      {/* 檯燈 */}
      <G transform="translate(318 118)">
        <Path d="M-40 -60 L-66 0 H-8 Z" fill={c.sun100} opacity={0.75} />
        <Rect x="-12" y="-5" width="24" height="5" rx="2.5" fill={c.sea700} />
        <Path d="M0 -5 V-44 Q0 -64 -22 -64" stroke={c.sea700} strokeWidth="3" fill="none" strokeLinecap="round" />
        <Path d="M-12 -70 Q-40 -72 -44 -56 H-18 Q-16 -64 -12 -70 Z" fill={c.sea500} />
        <Rect x="-38" y="-58" width="14" height="3" rx="1.5" fill={c.sun400} />
      </G>
    </>
  );
}

/* ───────────────────────── mountain：山峰插旗、雲海、松樹、小徑、飛鳥 ───────────────────────── */
function MountainScene() {
  return (
    <>
      <Sky id="mtSky" top={c.sea400} mid={c.sea100} bottom={c.sea50} />
      <Sun x={118} y={-26} r={12} id="mtSun" />
      <Cloud x={276} y={44} s={0.85} />
      <Cloud x={250} y={-46} s={1.1} />
      <Cloud x={92} y={30} s={0.6} opacity={0.9} />
      <Gull x={232} y={4} s={0.9} />
      <Gull x={246} y={-4} s={0.65} />
      <Sparkle x={212} y={-14} s={1} fill={c.white} />

      <Path d="M-10 120 L60 64 Q66 59 72 64 L120 100 L150 82 L200 120 Z" fill={c.sea200} />
      <Path d="M220 120 L274 72 Q280 67 286 72 L370 120 Z" fill={c.sea200} />
      {/* 主峰：亮面＋暗面 */}
      <Path d="M90 128 L174 34 Q180 28 186 34 L280 128 Z" fill={c.sea400} />
      <Path d="M180 30 Q183 31 186 34 L280 128 H200 Q190 100 196 80 Q186 60 180 30 Z" fill={c.sea600} opacity={0.85} />
      <Path d="M163 47 L174 34 Q180 28 186 34 L198 48 L190 54 L182 46 L174 54 L168 50 Z" fill={c.white} />
      <Line x1="180" y1="31" x2="180" y2="12" stroke={c.ink700} strokeWidth="2" strokeLinecap="round" />
      <Path d="M181 13 Q190 10 196 15 Q190 20 181 22 Z" fill={c.coral400} />

      {/* 山腰雲海 */}
      <Path d="M60 100 Q90 88 120 98 Q150 86 180 96 Q214 84 250 98 Q280 90 310 100 Z" fill={c.white} opacity={0.75} />

      <Path d="M0 116 Q70 98 150 118 Q240 100 360 114 V160 H0 Z" fill={c.leaf300} />
      <Path d="M0 136 Q100 120 200 136 Q290 124 360 134 V160 H0 Z" fill={c.leaf500} />
      <Path d="M150 160 Q140 146 170 140 Q206 134 188 124 Q176 118 186 108" stroke={c.sand100} strokeWidth="7" fill="none" strokeLinecap="round" />
      <Path d="M186 104 Q190 92 184 82 Q178 72 182 62" stroke={c.white} strokeWidth="2" fill="none" strokeDasharray="3 5" strokeLinecap="round" opacity={0.8} />

      <Pine x={112} y={124} s={0.9} />
      <Pine x={126} y={126} s={0.7} />
      <Pine x={234} y={128} s={0.8} />
      <Pine x={254} y={122} s={0.85} />
      <Pine x={268} y={124} s={1} />
      <Pine x={300} y={118} s={0.7} />
      {/* 小帳篷 */}
      <G transform="translate(84 146)">
        <Path d="M-14 0 L0 -18 L14 0 Z" fill={c.sun400} />
        <Path d="M0 -18 L4 0 H-4 Z" fill={c.sun700} opacity={0.6} />
      </G>
    </>
  );
}

export const SCENES: Record<CoverKey, SceneDef> = {
  boat: { focusX: 190, base: c.sea100, Scene: BoatScene },
  book: { focusX: 186, base: c.sun100, Scene: BookScene },
  run: { focusX: 180, base: c.sea50, Scene: RunScene },
  code: { focusX: 182, base: c.sea50, Scene: CodeScene },
  pen: { focusX: 172, base: c.sun100, Scene: PenScene },
  mountain: { focusX: 180, base: c.sea100, Scene: MountainScene },
};
