/**
 * 計時動畫（網頁 src/components/timer/TimerScene.tsx 的原生版）：依房間封面換場景。
 * 划船、翻書、跑步、打程式、寫字、爬山。計時中播放、暫停時停在當下的畫面、減少動態時靜止。
 *
 * 做法：一個共用的時鐘 t（秒，useFrameCallback 只在計時中前進）。會動的部位各自畫在一層
 * 「整張大小的 View＋同一個 240×120 viewBox 的 Svg」裡，用 Reanimated 動那一層 View 的
 * translate／rotate／scale／skew（transformOrigin＝那個部位的關節）——View 的 transform
 * 在 Android、iOS、網頁都穩定（SVG 群組的 transform 在原生上不能直接用 animatedProps 動）。
 * 巢狀的層（大腿→小腿）就是 View 包 View，旋轉會自然疊加。
 */
import { createContext, memo, useContext, useEffect, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedProps, useAnimatedStyle, useFrameCallback, useReducedMotion, useSharedValue, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from "react-native-svg";
import type { CoverKey } from "@paipai/core/types";
import { palette as P } from "@/theme";

const ALine = Animated.createAnimatedComponent(Line);
const APath = Animated.createAnimatedComponent(Path);

const W = 240;
const H = 120;
const SAND100 = "#fbf1e1";
const SAND300 = "#e2c9a0";

/* ───────── 小工具（worklet） ───────── */
const TAU = Math.PI * 2;
function ph(t: number, period: number, offset = 0) {
  "worklet";
  const x = (t / period + offset) % 1;
  return x < 0 ? x + 1 : x;
}
function sw(t: number, period: number, offset = 0) {
  "worklet";
  return Math.sin(ph(t, period, offset) * TAU);
}
/** 關鍵影格線性內插：ks = [[0, v0], [0.2, v1], ..., [1, vN]] */
function kf(x: number, ks: number[][]) {
  "worklet";
  for (let i = 1; i < ks.length; i++) {
    if (x <= ks[i][0]) {
      const x0 = ks[i - 1][0];
      const v0 = ks[i - 1][1];
      const x1 = ks[i][0];
      const v1 = ks[i][1];
      return v0 + ((v1 - v0) * (x - x0)) / Math.max(1e-6, x1 - x0);
    }
  }
  return ks[ks.length - 1][1];
}

type Clock = SharedValue<number>;
/** 一層的動作（SVG 單位；deg＝度） */
interface Move {
  dx?: number;
  dy?: number;
  deg?: number;
  sx?: number;
  sy?: number;
  skewY?: number;
  op?: number;
}

/** 畫布資訊：時鐘＋SVG 單位換算成像素的比例 */
const Ctx = createContext<{ t: Clock; k: number }>(null as never);

/** 一整張大小的 Svg（同一個 viewBox），給靜態或某一層的圖形用 */
function S({ children }: { children: ReactNode }) {
  return (
    <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${W} ${H}`} pointerEvents="none">
      {children}
    </Svg>
  );
}

/** 會動的一層：以 (ox, oy)（SVG 座標）為原點旋轉／縮放 */
function Layer({ ox = W / 2, oy = H / 2, move, children }: { ox?: number; oy?: number; move: (t: number) => Move; children: ReactNode }) {
  const { t, k } = useContext(Ctx);
  const style = useAnimatedStyle(() => {
    const m = move(t.value);
    return {
      opacity: m.op ?? 1,
      transform: [
        { translateX: (m.dx ?? 0) * k },
        { translateY: (m.dy ?? 0) * k },
        { rotate: `${m.deg ?? 0}deg` },
        { skewY: `${m.skewY ?? 0}deg` },
        { scaleX: m.sx ?? 1 },
        { scaleY: m.sy ?? 1 },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transformOrigin: `${(ox / W) * 100}% ${(oy / H) * 100}%` }, style]}>
      {children}
    </Animated.View>
  );
}

/* ───────── 划船 ───────── */
const WAVE = (y: number, amp: number) => {
  let d = `M0 ${y}`;
  for (let x = 0; x < 480; x += 40) d += ` q10 ${-amp} 20 0 t20 0`;
  return `${d} L480 120 L0 120 Z`;
};
const cloudDrift = (t: number): Move => {
  "worklet";
  return { dx: (sw(t, 28) + 1) * 9 };
};
function BoatScene() {
  return (
    <>
      <S>
        <Circle cx="200" cy="28" r="12" fill={P.sun400} opacity={0.9} />
      </S>
      <Layer move={cloudDrift}>
        <S>
          <Path d="M30 30 a8 8 0 0 1 14 -5 a10 10 0 0 1 18 4 a6 6 0 0 1 0 12 h-30 a6 6 0 0 1 -2 -11 z" fill="#fff" opacity={0.5} />
        </S>
      </Layer>
      <Layer
        move={(t) => {
          "worklet";
          return { dx: -40 - ph(t, 5) * 40 };
        }}
      >
        <S>
          <Path d={WAVE(84, 5)} fill={P.sea300} opacity={0.55} />
        </S>
      </Layer>
      <Layer
        ox={120}
        oy={84}
        move={(t) => {
          "worklet";
          return { dy: -1.5 + sw(t, 2.4) * 1.5, deg: sw(t, 2.4) * 2 };
        }}
      >
        <Layer
          ox={140}
          oy={76}
          move={(t) => {
            "worklet";
            const s = sw(t, 1.6, 0.25);
            return { dx: -1 - s * 4, deg: 1 - s * 13 };
          }}
        >
          <S>
            <Line x1="126" y1="64" x2="174" y2="96" stroke={SAND300} strokeWidth={3} strokeLinecap="round" />
            <Ellipse cx="176" cy="98" rx="7" ry="3" transform="rotate(34 176 98)" fill={SAND300} />
          </S>
        </Layer>
        <Layer
          ox={116}
          oy={76}
          move={(t) => {
            "worklet";
            return { deg: -1 - sw(t, 1.6, 0.25) * 13 };
          }}
        >
          <S>
            <Line x1="116" y1="76" x2="112" y2="58" stroke={P.sun400} strokeWidth={10} strokeLinecap="round" />
            <Circle cx="111" cy="47" r="7" fill={SAND100} />
            <Path d="M104 45 a7 7 0 0 1 14 0 z" fill={P.coral400} />
            <Line x1="113" y1="60" x2="127" y2="65" stroke={SAND100} strokeWidth={4.5} strokeLinecap="round" />
          </S>
        </Layer>
        <S>
          <Path d="M74 76 L166 76 Q160 92 142 94 L98 94 Q80 92 74 76 Z" fill={P.coral400} />
          <Path d="M78 80 L162 80" stroke={SAND100} strokeWidth={2.5} strokeLinecap="round" opacity={0.8} />
        </S>
      </Layer>
      <Layer
        move={(t) => {
          "worklet";
          return { dx: -80 + ph(t, 3.2) * 40 };
        }}
      >
        <S>
          <Path d={WAVE(92, 6)} fill={P.sea200} opacity={0.9} />
        </S>
      </Layer>
    </>
  );
}

/* ───────── 翻書 ───────── */
const LEFT_PAGE = "M120 38 Q96 30 62 34 L62 94 Q96 90 120 98 Z";
const RIGHT_PAGE = "M120 38 Q144 30 178 34 L178 94 Q144 90 120 98 Z";
function PageLines({ side }: { side: "l" | "r" }) {
  const xs = side === "l" ? [70, 112] : [128, 170];
  return (
    <G stroke={SAND300} strokeWidth={2} strokeLinecap="round">
      {[48, 56, 64, 72, 80].map((y, i) => (
        <Line key={y} x1={xs[0]} y1={y} x2={i === 4 ? (xs[0] + xs[1]) / 2 : xs[1]} y2={y} />
      ))}
    </G>
  );
}
const FLIP = 3.4;
function BookScene() {
  return (
    <>
      <S>
        <Ellipse cx="120" cy="104" rx="70" ry="5" fill={P.sea700} opacity={0.35} />
        <Path d="M116 98 L116 116 L119.5 112.5 L123 116 L123 98 Z" fill={P.sun400} />
        <Path d="M120 42 Q94 34 56 38 L56 100 Q94 96 120 104 Q146 96 184 100 L184 38 Q146 34 120 42 Z" fill={P.coral400} />
        <Path d={LEFT_PAGE} fill="#fff" />
        <PageLines side="l" />
        <Path d={RIGHT_PAGE} fill="#fff" />
        <PageLines side="r" />
        <Line x1="120" y1="38" x2="120" y2="98" stroke={SAND300} strokeWidth={1.5} />
      </S>
      {/* 正在翻的那頁：以書脊為軸，從右邊翻到左邊 */}
      <Layer
        ox={120}
        oy={66}
        move={(t) => {
          "worklet";
          const x = ph(t, FLIP);
          return {
            sx: kf(x, [[0, 1], [0.14, 1], [0.48, 0.03], [0.84, -1], [1, -1]]),
            skewY: kf(x, [[0, 0], [0.14, 0], [0.48, -7], [0.84, 0], [1, 0]]),
            op: kf(x, [[0, 0], [0.1, 0], [0.14, 1], [0.84, 1], [0.94, 0], [1, 0]]),
          };
        }}
      >
        <S>
          <Path d={RIGHT_PAGE} fill="#fff" stroke={SAND300} strokeWidth={1.2} />
          <PageLines side="r" />
        </S>
      </Layer>
      <Layer
        ox={198}
        oy={37}
        move={(t) => {
          "worklet";
          const x = ph(t, FLIP);
          const s = kf(x, [[0, 0.4], [0.4, 0.4], [0.6, 1], [0.85, 0.6], [1, 0.6]]);
          return { sx: s, sy: s, op: kf(x, [[0, 0], [0.4, 0], [0.6, 1], [0.85, 0], [1, 0]]) };
        }}
      >
        <S>
          <Path d="M196 30 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 z" fill={P.sun400} />
        </S>
      </Layer>
    </>
  );
}

/* ───────── 跑步 ───────── */
const RUN = 0.72;
const THIGH = [[0, -38], [0.2, -12], [0.4, 18], [0.55, 32], [0.72, 12], [0.86, -28], [1, -38]];
const SHIN = [[0, 18], [0.2, 22], [0.4, 18], [0.55, 48], [0.72, 108], [0.86, 78], [1, 18]];
function Leg({ far }: { far?: boolean }) {
  const off = far ? 0.5 : 0;
  return (
    <Layer
      ox={118}
      oy={62}
      move={(t) => {
        "worklet";
        return { deg: kf(ph(t, RUN, off), THIGH) };
      }}
    >
      <S>
        <Line x1="118" y1="62" x2="118" y2="82" stroke={far ? P.sea300 : P.sea200} strokeWidth={9} strokeLinecap="round" />
      </S>
      <Layer
        ox={118}
        oy={82}
        move={(t) => {
          "worklet";
          return { deg: kf(ph(t, RUN, off), SHIN) };
        }}
      >
        <S>
          <Line x1="118" y1="82" x2="118" y2="100" stroke={far ? SAND300 : SAND100} strokeWidth={7} strokeLinecap="round" />
          <Path d="M115 99 L126 99 Q128 103 124 103 L115 103 Z" fill={far ? P.ink500 : P.ink700} />
        </S>
      </Layer>
    </Layer>
  );
}
function Arm({ far }: { far?: boolean }) {
  const off = far ? 0.5 : 0;
  return (
    <Layer
      ox={122}
      oy={39}
      move={(t) => {
        "worklet";
        return { deg: -3 + sw(t, RUN, off + 0.25) * 45 };
      }}
    >
      <S>
        <Line x1="122" y1="39" x2="122" y2="52" stroke={far ? SAND300 : SAND100} strokeWidth={5.5} strokeLinecap="round" />
        <Line x1="122" y1="39" x2="122" y2="44" stroke={far ? P.coral700 : P.coral400} strokeWidth={7.5} strokeLinecap="round" />
      </S>
      <Layer
        ox={122}
        oy={52}
        move={(t) => {
          "worklet";
          return { deg: -87 + sw(t, RUN, off + 0.25) * 25 };
        }}
      >
        <S>
          <Line x1="122" y1="52" x2="122" y2="63" stroke={far ? SAND300 : SAND100} strokeWidth={5.5} strokeLinecap="round" />
        </S>
      </Layer>
    </Layer>
  );
}
function SpeedLine({ x1, y, x2, off }: { x1: number; y: number; x2: number; off: number }) {
  return (
    <Layer
      move={(t) => {
        "worklet";
        const x = ph(t, 0.9, off);
        return { dx: 16 - x * 46, op: kf(x, [[0, 0], [0.3, 1], [1, 0]]) * 0.55 };
      }}
    >
      <S>
        <Line x1={x1} y1={y} x2={x2} y2={y} stroke="#fff" strokeWidth={2.5} strokeLinecap="round" />
      </S>
    </Layer>
  );
}
function Ground() {
  const { t } = useContext(Ctx);
  const ground = useAnimatedProps(() => ({ strokeDashoffset: ph(t.value, RUN) * 36 }));
  return (
    <S>
      <Line x1="0" y1="102" x2="240" y2="102" stroke="#fff" strokeWidth={2} opacity={0.35} />
      <ALine animatedProps={ground} x1="0" y1="109" x2="240" y2="109" stroke="#fff" strokeWidth={2.5} strokeDasharray="14 22" strokeLinecap="round" opacity={0.4} />
    </S>
  );
}
function RunScene() {
  return (
    <>
      <S>
        <Circle cx="40" cy="30" r="10" fill={P.sun400} opacity={0.85} />
      </S>
      <Ground />
      <SpeedLine x1={70} y={44} x2={88} off={0} />
      <SpeedLine x1={62} y={58} x2={84} off={0.33} />
      <SpeedLine x1={74} y={72} x2={90} off={0.66} />
      <Layer
        move={(t) => {
          "worklet";
          return { dy: -1 - sw(t, RUN / 2, 0.15) * 2 };
        }}
      >
        <Arm far />
        <Leg far />
        <S>
          <Line x1="123" y1="38" x2="118" y2="61" stroke={P.coral400} strokeWidth={11} strokeLinecap="round" />
          <Circle cx="127" cy="25" r="8.5" fill={SAND100} />
          <Path d="M119 23 a8.5 8.5 0 0 1 16.5 -2 l-3 1 q-6 -3 -13.5 1 z" fill={P.ink700} />
        </S>
        <Leg />
        <Arm />
      </Layer>
    </>
  );
}

/* ───────── 打程式 ───────── */
const CODE_LINES = [
  { x: 80, w: 34, c: P.coral400 },
  { x: 88, w: 46, c: P.sea300 },
  { x: 96, w: 30, c: P.leaf300 },
  { x: 96, w: 50, c: P.sun400 },
  { x: 88, w: 22, c: P.sea300 },
  { x: 80, w: 12, c: P.coral400 },
];
function CodeLine({ i }: { i: number }) {
  const { t } = useContext(Ctx);
  const l = CODE_LINES[i];
  const y = 33 + i * 9;
  const p = useAnimatedProps(() => {
    const x = ph(t.value, 5.5) * 100;
    const start = 4 + i * 13;
    const end = start + 10;
    let s = x <= start ? 0 : x < end ? (x - start) / 10 : x <= 90 ? 1 : x < 96 ? 1 - (x - 90) / 6 : 0;
    s = Math.floor(s * 5) / 5; // 一格一格打出來
    return { x2: l.x + Math.max(0.01, l.w * s), opacity: s > 0 ? 1 : 0 };
  });
  return <ALine animatedProps={p} x1={l.x} y1={y} y2={y} stroke={l.c} strokeWidth={3.5} strokeLinecap="round" />;
}
function Steam({ x, off }: { x: number; off: number }) {
  return (
    <Layer
      move={(t) => {
        "worklet";
        const k = ph(t, 2.4, off);
        return { dy: 4 - k * 10, op: kf(k, [[0, 0], [0.4, 0.7], [1, 0]]) };
      }}
    >
      <S>
        <Path d={`M${x} 78 q-3 -5 0 -9 t0 -9`} stroke="#fff" strokeWidth={2} fill="none" strokeLinecap="round" />
      </S>
    </Layer>
  );
}
function CodeScene() {
  return (
    <>
      <S>
        <Rect x="66" y="18" width="108" height="72" rx="7" fill={SAND100} />
        <Rect x="71" y="23" width="98" height="62" rx="4" fill={P.ink900} />
        {CODE_LINES.map((_, i) => (
          <CodeLine key={i} i={i} />
        ))}
        <Path d="M58 90 L182 90 L196 100 Q196 103 192 103 L48 103 Q44 103 44 100 Z" fill={SAND300} />
        <Rect x="104" y="92" width="32" height="4" rx="2" fill={SAND100} />
        <Path d="M200 84 h16 v12 a5 5 0 0 1 -5 5 h-6 a5 5 0 0 1 -5 -5 z" fill={P.coral400} />
        <Path d="M216 88 a4 4 0 0 1 0 8" stroke={P.coral400} strokeWidth={2.5} fill="none" />
      </S>
      <Layer
        move={(t) => {
          "worklet";
          return { op: ph(t, 1) < 0.5 ? 1 : 0 };
        }}
      >
        <S>
          <Rect x="160" y="74" width="2.5" height="7" fill="#fff" />
        </S>
      </Layer>
      <Steam x={204} off={0} />
      <Steam x={211} off={0.5} />
    </>
  );
}

/* ───────── 寫字 ───────── */
const SCRIBBLE = (() => {
  let d = "M60 64";
  for (let i = 0; i < 7; i++) d += i === 0 ? " q4 -12 8 0 t8 0" : " t8 0 t8 0";
  return d;
})();
const SCRIBBLE_LEN = 260;
function Ink() {
  const { t } = useContext(Ctx);
  const ink = useAnimatedProps(() => {
    const x = ph(t.value, 4);
    return { strokeDashoffset: kf(x, [[0, SCRIBBLE_LEN], [0.75, 0], [1, 0]]), strokeOpacity: kf(x, [[0, 1], [0.9, 1], [1, 0]]) };
  });
  return <APath animatedProps={ink} d={SCRIBBLE} stroke={P.sea600} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${SCRIBBLE_LEN} ${SCRIBBLE_LEN}`} />;
}
function PenScene() {
  return (
    <Layer
      ox={120}
      oy={66}
      move={() => {
        "worklet";
        return { deg: -3 };
      }}
    >
      <S>
        <Rect x="38" y="28" width="164" height="78" rx="6" fill="#fff" />
        <G stroke={P.sea100} strokeWidth={1.5}>
          <Line x1="48" y1="48" x2="192" y2="48" />
          <Line x1="48" y1="70" x2="192" y2="70" />
          <Line x1="48" y1="92" x2="192" y2="92" />
        </G>
        <Path d="M54 86 q6 -10 14 0 t16 -2 t20 1" stroke={P.sea300} strokeWidth={2.5} fill="none" strokeLinecap="round" />
        <Ink />
      </S>
      <Layer
        move={(t) => {
          "worklet";
          const x = ph(t, 4);
          const dx = kf(x, [[0, 0], [0.75, 120], [0.86, 120], [1, 0]]);
          const lift = kf(x, [[0, 0], [0.74, 0], [0.8, -10], [0.94, -10], [1, 0]]);
          const wig = kf(ph(t, 0.4), [[0, 0], [0.25, -6], [0.5, 0], [0.75, 6], [1, 0]]);
          return { dx, dy: wig + lift };
        }}
      >
        <S>
          <Line x1="60" y1="64" x2="88" y2="26" stroke={P.sun400} strokeWidth={5.5} strokeLinecap="round" />
          <Path d="M58 67 L60 59 L64 62 Z" fill={P.ink900} />
          <Path d="M130 2 L96 30" stroke={P.coral400} strokeWidth={16} strokeLinecap="round" />
          <Ellipse cx="78" cy="44" rx="11" ry="9" transform="rotate(-35 78 44)" fill={SAND100} />
          <Ellipse cx="70" cy="50" rx="4.5" ry="3.5" transform="rotate(-35 70 50)" fill={SAND100} />
        </S>
      </Layer>
    </Layer>
  );
}

/* ───────── 爬山 ───────── */
/** 爬山的人畫在原點（腳底 0,0），整個人放到斜坡上：translate(40 84) rotate(10) scale(1.35) */
const HIKER = "translate(40 84) rotate(10) scale(1.35)";
function Step({ off, color, x2 }: { off: number; color: string; x2: number }) {
  // 腿以髖關節（人座標 0,-8 → 畫布約 41.9,73.2）擺動
  return (
    <Layer
      ox={41.9}
      oy={73.2}
      move={(t) => {
        "worklet";
        return { deg: -3 + sw(t, 0.7, off) * 25 };
      }}
    >
      <S>
        <G transform={HIKER}>
          <Line x1="0" y1="-8" x2={x2} y2="0" stroke={color} strokeWidth={3} strokeLinecap="round" />
        </G>
      </S>
    </Layer>
  );
}
function MountainScene() {
  return (
    <>
      <Layer move={cloudDrift}>
        <S>
          <Path d="M168 26 a7 7 0 0 1 12 -4 a9 9 0 0 1 16 3 a5 5 0 0 1 0 10 h-26 a5 5 0 0 1 -2 -9 z" fill="#fff" opacity={0.55} />
        </S>
      </Layer>
      <S>
        <Path d="M120 106 L178 50 L236 106 Z" fill={P.sea300} opacity={0.6} />
        <Path d="M14 106 L110 22 L206 106 Z" fill={SAND300} />
        <Path d="M110 22 L95 35 L102 33 L109 39 L117 32 L125 35 Z" fill="#fff" />
        <Circle cx="36" cy="100" r="7" fill={P.leaf500} />
        <Circle cx="190" cy="101" r="6" fill={P.leaf500} />
        <Line x1="110" y1="22" x2="110" y2="6" stroke={SAND100} strokeWidth={2} strokeLinecap="round" />
      </S>
      <Layer
        ox={110}
        oy={10}
        move={(t) => {
          "worklet";
          return { sx: 0.875 + sw(t, 1.2) * 0.125 };
        }}
      >
        <S>
          <Path d="M110 6 L124 10 L110 14 Z" fill={P.coral400} />
        </S>
      </Layer>
      <Layer
        move={(t) => {
          "worklet";
          const x = ph(t, 8);
          return { dx: x * 58, dy: -x * 50.8, op: kf(x, [[0, 0], [0.06, 1], [0.88, 1], [1, 0]]) };
        }}
      >
        <Step off={0} color={P.ink700} x2={-1} />
        <Step off={0.5} color={P.ink900} x2={1} />
        <S>
          <G transform={HIKER}>
            <Rect x="-6" y="-17" width="5" height="8" rx="1.5" fill={P.sun400} />
            <Line x1="0" y1="-8" x2="1.5" y2="-16" stroke={P.coral400} strokeWidth={4.5} strokeLinecap="round" />
            <Circle cx="3" cy="-20" r="3.2" fill={SAND100} />
            <Line x1="2" y1="-14" x2="7" y2="-9" stroke={SAND100} strokeWidth={2} strokeLinecap="round" />
            <Line x1="7" y1="-12" x2="9" y2="1" stroke={SAND100} strokeWidth={1.3} strokeLinecap="round" />
          </G>
        </S>
      </Layer>
    </>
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

export const TimerScene = memo(function TimerScene({ cover, running, height = 120, style }: { cover: CoverKey | string | null | undefined; running: boolean; height?: number; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const t = useSharedValue(1.3); // 靜止時也停在好看的一格
  const frame = useFrameCallback((f) => {
    t.value += Math.min(0.1, (f.timeSincePreviousFrame ?? 16) / 1000);
  }, false);
  useEffect(() => {
    frame.setActive(running && !reduce);
  }, [running, reduce, frame]);
  const Scene = SCENES[(cover as CoverKey) ?? "boat"] ?? BoatScene;
  return (
    <View style={[{ height, width: height * 2, alignSelf: "center" }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
      <Ctx.Provider value={{ t, k: height / H }}>
        <Scene />
      </Ctx.Provider>
    </View>
  );
});
