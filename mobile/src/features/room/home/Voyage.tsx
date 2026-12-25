/**
 * 共同進度的航行圖（網頁 src/components/boat/Voyage.tsx 的原生版）：
 * 依時段換天色的海面、起點碼頭、虛線航線（走過的變綠）、遠方燈塔小島（過 80% 變森林島），
 * 小船依進度往前（彈簧移動）、上下輕輕起伏。
 *
 * 背景是一張 360×150 的 SVG；船是疊在上面的另一張小 SVG，用 Reanimated 動位置（UI 執行緒）。
 */
import { memo, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { skyPhase, type SkyPhase } from "@paipai/core/selectors";
import { palette } from "@/theme";
import { spring } from "@/theme/motion";

const VB_W = 360;
const VB_H = 150;
const START_X = 34;
const END_X = 300;
const WATER_Y = 96;

interface Pal {
  sky: [string, string, string];
  water: [string, string];
  wave: string;
  wavesOpacity: number;
  cloud: string;
  cloudOpacity: number;
  route: string;
  dock: string;
}

const PALETTE: Record<SkyPhase, Pal> = {
  dawn: { sky: [palette.coral100, palette.sun100, palette.sea50], water: ["#c9dcef", palette.sea100], wave: "#fff", wavesOpacity: 0.85, cloud: "#fff", cloudOpacity: 0.85, route: palette.sea300, dock: palette.sand300 },
  day: { sky: [palette.sea100, palette.sea50, palette.sea50], water: [palette.sea200, palette.sea100], wave: "#fff", wavesOpacity: 0.9, cloud: "#fff", cloudOpacity: 0.95, route: palette.sea300, dock: palette.sand300 },
  sunset: { sky: ["#8a6f9e", palette.coral400, palette.sun100], water: ["#c07a7c", "#e3b3a8"], wave: palette.sun100, wavesOpacity: 0.7, cloud: palette.coral100, cloudOpacity: 0.7, route: palette.sun100, dock: palette.sand200 },
  night: { sky: [palette.ink900, "#163a5e", palette.sea700], water: ["#14304f", "#123f6b"], wave: palette.sea300, wavesOpacity: 0.45, cloud: palette.sea600, cloudOpacity: 0.35, route: palette.sea400, dock: palette.ink500 },
};

/** 每週換一種雲與鳥的位置 */
const LAYOUTS: { clouds: [number, number, number][]; birds: [number, number][] }[] = [
  { clouds: [[80, 32, 1], [190, 22, 0.7]], birds: [[140, 40], [152, 34]] },
  { clouds: [[60, 26, 0.8], [150, 38, 1], [235, 20, 0.6]], birds: [[220, 46]] },
  { clouds: [[120, 24, 1.1], [215, 36, 0.7]], birds: [[60, 44], [72, 38], [84, 46]] },
];

const STARS = [
  [40, 22, 1.2],
  [78, 44, 0.9],
  [118, 18, 1.1],
  [160, 50, 0.8],
  [196, 26, 1.3],
  [236, 14, 0.9],
  [252, 56, 0.8],
  [330, 60, 1],
  [20, 62, 0.8],
];

function Cloud({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Ellipse cx="0" cy="0" rx="22" ry="7" />
      <Ellipse cx="13" cy="-5" rx="12" ry="7" />
      <Ellipse cx="-8" cy="-3" rx="9" ry="5" />
    </G>
  );
}

function Tree({ x, y, s = 1, kind }: { x: number; y: number; s?: number; kind: "round" | "pine" }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Rect x="-1.2" y="-6" width="2.4" height="7" rx="1" fill={palette.sun700} />
      {kind === "round" ? (
        <>
          <Circle cx="0" cy="-11" r="7" fill={palette.leaf600} />
          <Circle cx="-2.2" cy="-13" r="3.2" fill={palette.leaf500} />
        </>
      ) : (
        <>
          <Path d="M0 -24 L7 -10 H-7 Z" fill={palette.leaf600} />
          <Path d="M0 -19 L8 -5 H-8 Z" fill={palette.leaf500} />
        </>
      )}
    </G>
  );
}

/** 時段每分鐘重算一次 */
function useSky(): SkyPhase {
  const [p, setP] = useState(() => skyPhase());
  useEffect(() => {
    const id = setInterval(() => setP(skyPhase()), 60_000);
    return () => clearInterval(id);
  }, []);
  return p;
}

const Background = memo(function Background({ phase, week, p, arrived }: { phase: SkyPhase; week: number; p: number; arrived: boolean }) {
  const pal = PALETTE[phase];
  const layout = LAYOUTS[(Math.max(1, week) - 1) % LAYOUTS.length];
  const forest = p >= 0.8;
  const night = phase === "night";
  const boatX = START_X + (END_X - START_X) * p;
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${VB_W} ${VB_H}`}>
      <Defs>
        <LinearGradient id="vsky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={pal.sky[0]} />
          <Stop offset="0.6" stopColor={pal.sky[1]} />
          <Stop offset="1" stopColor={pal.sky[2]} />
        </LinearGradient>
        <LinearGradient id="vsea" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={pal.water[0]} />
          <Stop offset="1" stopColor={pal.water[1]} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width={VB_W} height={VB_H} fill="url(#vsky)" />

      {phase === "day" && <Circle cx="292" cy="34" r="12" fill={palette.sun100} stroke={palette.sun400} strokeOpacity={0.35} strokeWidth={5} />}
      {phase === "dawn" && <Circle cx="74" cy={WATER_Y - 2} r="16" fill={palette.sun400} opacity={0.85} />}
      {phase === "sunset" && (
        <>
          <Circle cx="236" cy={WATER_Y - 4} r="26" fill={palette.sun100} opacity={0.35} />
          <Circle cx="236" cy={WATER_Y - 4} r="17" fill={palette.sun400} />
        </>
      )}
      {night && (
        <>
          {/* 月牙：亮圓＋天色圓蓋住一邊 */}
          <Circle cx="292" cy="32" r="13" fill={palette.sand50} />
          <Circle cx="300" cy="27" r="11" fill={pal.sky[0]} />
          <G fill="#fff">
            {STARS.map(([x, y, r]) => (
              <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
            ))}
          </G>
        </>
      )}

      <G fill={pal.cloud} opacity={pal.cloudOpacity}>
        {layout.clouds.map(([x, y, s]) => (
          <Cloud key={`${x}-${y}`} x={x} y={y} s={s} />
        ))}
      </G>
      {(phase === "day" || phase === "dawn") && (
        <G fill="none" stroke={palette.ink500} strokeWidth={1.3} strokeLinecap="round" opacity={0.6}>
          {layout.birds.map(([x, y]) => (
            <Path key={`${x}-${y}`} d={`M${x - 4} ${y - 2} q2 -2 4 0 q2 -2 4 0`} />
          ))}
        </G>
      )}

      <Rect x="0" y={WATER_Y} width={VB_W} height={VB_H - WATER_Y} fill="url(#vsea)" />
      {phase === "sunset" && (
        <G stroke={palette.sun400} strokeWidth={2} strokeLinecap="round" opacity={0.6}>
          <Line x1="222" y1={WATER_Y + 5} x2="250" y2={WATER_Y + 5} />
          <Line x1="228" y1={WATER_Y + 10} x2="244" y2={WATER_Y + 10} />
        </G>
      )}

      {/* 終點：小島＋燈塔；過 80% 變成森林島 */}
      {forest ? (
        <G>
          <Path d={`M${END_X + 6} ${WATER_Y + 2} q12 -26 34 -21 q16 4 24 21 Z`} fill={palette.leaf500} />
          <Path d={`M${END_X + 6} ${WATER_Y + 2} q28 -9 58 0 Z`} fill={palette.sand200} />
          <Tree x={END_X + 15} y={WATER_Y - 5} s={0.75} kind="pine" />
          <Tree x={END_X + 20} y={WATER_Y - 11} s={0.95} kind="round" />
          <Tree x={END_X + 44} y={WATER_Y - 11} s={0.95} kind="pine" />
          <Tree x={END_X + 54} y={WATER_Y - 2} s={0.75} kind="round" />
        </G>
      ) : (
        <Path d={`M${END_X + 6} ${WATER_Y + 1} q20 -22 46 0 Z`} fill={palette.leaf300} />
      )}
      <G transform={forest ? "translate(0 -10)" : undefined}>
        <Rect x={END_X + 26} y={WATER_Y - 30} width="7" height="22" rx="2" fill="#fff" stroke={palette.sea300} strokeWidth={1.2} />
        <Rect x={END_X + 26} y={WATER_Y - 22} width="7" height="4" fill={palette.coral100} />
        <Path d={`M${END_X + 24.5} ${WATER_Y - 30} h10 l-5 -6 Z`} fill={palette.sea400} />
        {(arrived || night || phase === "sunset") && (
          <>
            <Circle cx={END_X + 29.5} cy={WATER_Y - 37} r="7" fill={palette.sun400} opacity={0.25} />
            <Circle cx={END_X + 29.5} cy={WATER_Y - 37} r="3" fill={palette.sun400} />
          </>
        )}
      </G>

      {/* 起點碼頭 */}
      <G stroke={pal.dock} strokeWidth={3} strokeLinecap="round">
        <Line x1={START_X - 22} y1={WATER_Y - 2} x2={START_X - 6} y2={WATER_Y - 2} />
        <Line x1={START_X - 18} y1={WATER_Y - 2} x2={START_X - 18} y2={WATER_Y + 8} />
        <Line x1={START_X - 10} y1={WATER_Y - 2} x2={START_X - 10} y2={WATER_Y + 8} />
      </G>

      {/* 航線：走過＝綠色實線，還沒走＝虛線；25／50／75% 的小圓點 */}
      <Line x1={START_X} y1={WATER_Y + 14} x2={END_X + 14} y2={WATER_Y + 14} stroke={pal.route} strokeWidth={2} strokeDasharray="3 6" strokeLinecap="round" />
      {p > 0 && <Line x1={START_X} y1={WATER_Y + 14} x2={boatX} y2={WATER_Y + 14} stroke={palette.leaf500} strokeWidth={2.5} strokeLinecap="round" />}
      {[0.25, 0.5, 0.75].map((m) => (
        <Circle
          key={m}
          cx={START_X + (END_X - START_X) * m}
          cy={WATER_Y + 14}
          r="3"
          fill={p >= m ? palette.leaf500 : "#fff"}
          stroke={p >= m ? palette.leaf500 : palette.sea300}
          strokeWidth={1.5}
        />
      ))}

      <G fill="none" stroke={pal.wave} strokeWidth={1.6} strokeLinecap="round" opacity={pal.wavesOpacity}>
        <Path d="M60 128 q6 -4 12 0 t12 0" />
        <Path d="M170 134 q6 -4 12 0 t12 0" />
        <Path d="M250 124 q6 -4 12 0 t12 0" />
      </G>
    </Svg>
  );
});

/** 船：自己一張 SVG（viewBox -24 -44 48 56，原點在水面） */
const BOAT_W = 48;
const BOAT_H = 56;
function Boat() {
  return (
    <Svg width="100%" height="100%" viewBox="-24 -44 48 56">
      <Line x1="0" y1="-4" x2="0" y2="-40" stroke={palette.ink700} strokeWidth={1.6} strokeLinecap="round" />
      <Path d="M1.5 -38 Q18 -22 15 -8 H1.5 Z" fill="#fff" stroke={palette.sea400} strokeWidth={1.4} strokeLinejoin="round" />
      <Path d="M-1.5 -33 Q-11 -24 -9.5 -18 H-1.5 Z" fill={palette.sea200} />
      <Path d="M0 -40 l8 3 l-8 3 Z" fill={palette.leaf500} />
      <G transform="translate(-12 0)">
        <Rect x="-3.6" y="-10.5" width="7.2" height="6.5" rx="2.6" fill={palette.sun400} />
        <Circle cx="0" cy="-13.4" r="3.1" fill={palette.coral100} />
        <Path d="M-3.1 -13.8 a3.1 3.1 0 0 1 6.2 0 q-3.1 -1.3 -6.2 0 Z" fill={palette.ink700} />
      </G>
      <Path d="M-20 -5 H21 Q18 7 8 8 H-10 Q-18 6 -20 -5 Z" fill={palette.sea500} />
      <Path d="M-20 -5 H21" stroke={palette.sea700} strokeWidth={1.4} strokeLinecap="round" />
      <Circle cx="-8" cy="1" r="1.6" fill="#fff" />
      <Circle cx="0" cy="1" r="1.6" fill="#fff" />
      <Circle cx="8" cy="1" r="1.6" fill="#fff" />
    </Svg>
  );
}

export const Voyage = memo(function Voyage({ position, arrived = false, week = 1, label }: { position: number; arrived?: boolean; week?: number; label?: string }) {
  const phase = useSky();
  const reduce = useReducedMotion();
  const p = Math.max(0, Math.min(1, position || 0));
  const [w, setW] = useState(0);
  const scale = w / VB_W;

  // 船的位置（0..1）：從碼頭彈簧滑到目前進度
  const pos = useSharedValue(0);
  useEffect(() => {
    pos.value = reduce ? p : withSpring(p, spring.gentle);
  }, [p, reduce, pos]);
  // 上下起伏
  const bob = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    bob.value = withRepeat(withSequence(withTiming(-2, { duration: 1600, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 1600, easing: Easing.inOut(Easing.sin) })), -1);
  }, [bob, reduce]);

  const boatStyle = useAnimatedStyle(() => {
    const x = (START_X + (END_X - START_X) * pos.value) * scale;
    return { transform: [{ translateX: x - (BOAT_W / 2) * scale }, { translateY: (WATER_Y - 44 + bob.value) * scale }] };
  });

  return (
    <View
      style={styles.wrap}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label ?? `${Math.floor(p * 100)}%`}
      testID="room-voyage"
    >
      <Background phase={phase} week={week} p={p} arrived={arrived} />
      {w > 0 && (
        <Animated.View pointerEvents="none" style={[styles.boat, { width: BOAT_W * scale, height: BOAT_H * scale }, boatStyle]}>
          <Boat />
        </Animated.View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { width: "100%", aspectRatio: VB_W / VB_H, borderRadius: 18, overflow: "hidden" },
  boat: { position: "absolute", left: 0, top: 0 },
});
