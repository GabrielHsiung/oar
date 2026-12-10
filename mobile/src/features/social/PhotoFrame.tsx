/**
 * 我的相框（拍拍 Plus）：疊在照片上的一層裝飾（網頁 src/components/frames/PhotoFrame.tsx 的 react-native-svg 版）。
 * 不燒進圖檔、不吃點擊（pointerEvents none）。viewBox 100×100、preserveAspectRatio none，跟著容器縮放；
 * 大圖、限時動態、小格子都同一套比例。底邊留白依 core frames.ts 的 bottom（照片上貼底的字要往上讓）。
 *
 * 這是除了房間主題以外唯一允許自訂色碼的地方：相紙、金箔、底片本來就有自己的顏色。
 * 星光閃閃的星星會慢慢眨眼（Reanimated，UI 執行緒）；減少動態時靜止。
 */
import { memo, useEffect, useId } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop, Text as SvgText } from "react-native-svg";
import type { FrameId } from "@paipai/core/frames";
import { useLocale, useT } from "@/i18n";

const CREAM = "#fbf8f1";
const PAPER_LINE = "rgba(23,35,49,0.08)";

export const PhotoFrame = memo(function PhotoFrame({ frame, date }: { frame: FrameId | null | undefined; date?: string }) {
  useLocale();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  if (!frame) return null;
  return (
    <Svg viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {frame === "polaroid" && <Polaroid date={date} />}
      {frame === "film" && <Film uid={uid} />}
      {frame === "gold" && <Gold uid={uid} />}
      {frame === "sparkle" && <Sparkle uid={uid} />}
      {frame === "sticker" && <Sticker uid={uid} />}
      {frame === "stamp" && <Stamp date={date} />}
    </Svg>
  );
});

/** 外框減掉內框（evenodd） */
const ring = (t: number, r: number, b: number, l: number) => `M0 0H100V100H0Z M${l} ${t}V${100 - b}H${100 - r}V${t}Z`;

/* 拍立得：米白相紙、底邊寬、日期 */
function Polaroid({ date }: { date?: string }) {
  return (
    <>
      <Path d={ring(5, 5, 17, 5)} fill={CREAM} fillRule="evenodd" />
      <Rect x="5" y="5" width="90" height="78" fill="none" stroke={PAPER_LINE} strokeWidth="0.6" />
      {date ? (
        <SvgText x="93" y="94.5" textAnchor="end" fontSize="5.4" fill="#5b6675" fontStyle="italic">
          {date}
        </SvgText>
      ) : null}
      <SvgText x="7" y="94.5" fontSize="5" fill="#e78a9b">
        ♡
      </SvgText>
    </>
  );
}

/* 底片：黑色片框、上下齒孔、片邊字 */
const HOLES = Array.from({ length: 11 }, (_, i) => 3 + i * 9.4);
function Film({ uid }: { uid: string }) {
  return (
    <>
      <Defs>
        <LinearGradient id={`fm${uid}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#1c1a19" />
          <Stop offset="1" stopColor="#0d0c0c" />
        </LinearGradient>
      </Defs>
      <Path d={ring(11, 3, 11, 3)} fill={`url(#fm${uid})`} fillRule="evenodd" />
      <G fill="#f4efe6" opacity={0.9}>
        {HOLES.map((x) => (
          <G key={x}>
            <Rect x={x} y="2.4" width="4" height="4.6" rx="0.9" />
            <Rect x={x} y="93" width="4" height="4.6" rx="0.9" />
          </G>
        ))}
      </G>
      <SvgText x="4" y="10.2" fontSize="2.6" fill="#f0a23c" letterSpacing="0.4">
        PAIPAI 400
      </SvgText>
      <SvgText x="96" y="10.2" textAnchor="end" fontSize="2.6" fill="#f0a23c">
        ▸ 12A
      </SvgText>
      <Rect x="3" y="11" width="94" height="78" fill="none" stroke="rgba(0,0,0,0.35)" strokeWidth="0.5" />
    </>
  );
}

/* 金箔：細金邊＋內線＋四角小花飾 */
function Gold({ uid }: { uid: string }) {
  const g = `url(#gd${uid})`;
  const corner = (
    <G fill="none" stroke={g} strokeWidth="0.7" strokeLinecap="round">
      <Path d="M6.2 15 V6.2 H15" />
      <Path d="M8.4 11.5 Q8.4 8.4 11.5 8.4" />
      <Circle cx="8.4" cy="8.4" r="0.9" fill={g} stroke="none" />
    </G>
  );
  return (
    <>
      <Defs>
        <LinearGradient id={`gd${uid}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#a97b23" />
          <Stop offset="0.22" stopColor="#f3dc7c" />
          <Stop offset="0.45" stopColor="#c4912c" />
          <Stop offset="0.7" stopColor="#fff1b0" />
          <Stop offset="1" stopColor="#9c6f1e" />
        </LinearGradient>
      </Defs>
      <Path d={ring(3.2, 3.2, 3.2, 3.2)} fill={g} fillRule="evenodd" />
      <Rect x="4.6" y="4.6" width="90.8" height="90.8" fill="none" stroke={g} strokeWidth="0.35" />
      {corner}
      <G transform="translate(100 0) scale(-1 1)">{corner}</G>
      <G transform="translate(0 100) scale(1 -1)">{corner}</G>
      <G transform="translate(100 100) scale(-1 -1)">{corner}</G>
    </>
  );
}

/* 星光閃閃：柔光暈＋幾顆會眨眼的星星（RN SVG 不用 filter，改用疊兩層半透明表現光暈） */
const STAR = "M0 -1 C0.12 -0.18 0.18 -0.12 1 0 C0.18 0.12 0.12 0.18 0 1 C-0.12 0.18 -0.18 0.12 -1 0 C-0.18 -0.12 -0.12 -0.18 0 -1Z";
const STARS = [
  { x: 11, y: 12, r: 5.2, delay: 0 },
  { x: 19, y: 7, r: 2.2, delay: 1.1 },
  { x: 89, y: 10, r: 3.4, delay: 0.6 },
  { x: 90, y: 86, r: 6, delay: 1.6 },
  { x: 81, y: 93, r: 2.4, delay: 0.3 },
  { x: 8, y: 89, r: 3, delay: 2.1 },
];
const AnimatedPath = Animated.createAnimatedComponent(Path);
const TWINKLE_S = 2.8;

function Sparkle({ uid }: { uid: string }) {
  const reduce = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    t.value = withRepeat(withTiming(1, { duration: TWINKLE_S * 1000, easing: Easing.linear }), -1, false);
  }, [reduce, t]);
  return (
    <>
      <Defs>
        <RadialGradient id={`sp${uid}`} cx="0.5" cy="0.5" r="0.72">
          <Stop offset="0.62" stopColor="#fff" stopOpacity="0" />
          <Stop offset="1" stopColor="#fff" stopOpacity="0.55" />
        </RadialGradient>
      </Defs>
      <Rect width="100" height="100" fill={`url(#sp${uid})`} />
      <Rect x="1.2" y="1.2" width="97.6" height="97.6" rx="5" fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth="2.4" />
      <Rect x="1.6" y="1.6" width="96.8" height="96.8" rx="5" fill="none" stroke="#fff" strokeOpacity={0.85} strokeWidth="1.1" />
      {STARS.map((s, i) => (
        <G key={i} transform={`translate(${s.x} ${s.y}) scale(${s.r})`}>
          <Path d={STAR} fill="#fff6cc" opacity={0.45} transform="scale(1.5)" />
          <TwinkleStar t={t} phase={s.delay / TWINKLE_S} still={reduce} />
        </G>
      ))}
    </>
  );
}

function TwinkleStar({ t, phase, still }: { t: SharedValue<number>; phase: number; still: boolean }) {
  const props = useAnimatedProps(() => {
    if (still) return { opacity: 0.9 };
    const x = (t.value + phase) % 1;
    // 0 → 0.5 → 1：暗 → 亮 → 暗（和網頁 keyframes 一樣 0.35 ↔ 1）
    const k = 1 - Math.abs(x * 2 - 1);
    return { opacity: 0.35 + 0.65 * k };
  });
  return <AnimatedPath d={STAR} fill="#fff" animatedProps={props} />;
}

/* 貼紙邊：白色圓角貼紙邊＋兩段紙膠帶 */
const STICKER_IN = "M5 9 Q5 5 9 5 H91 Q95 5 95 9 V91 Q95 95 91 95 H9 Q5 95 5 91Z";
function Sticker({ uid }: { uid: string }) {
  return (
    <>
      <Defs>
        <Pattern id={`tp${uid}`} width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <Rect width="1.2" height="2.4" fill="#fff" opacity={0.35} />
        </Pattern>
      </Defs>
      <Path d={`M0 0H100V100H0Z ${STICKER_IN}`} fill="#fff" fillRule="evenodd" />
      <Path d={STICKER_IN} fill="none" stroke={PAPER_LINE} strokeWidth="0.5" />
      <G transform="rotate(-38 12 9)">
        <Rect x="-2" y="5.5" width="28" height="8" fill="#84cbff" opacity={0.78} />
        <Rect x="-2" y="5.5" width="28" height="8" fill={`url(#tp${uid})`} />
      </G>
      <G transform="rotate(-38 88 92)">
        <Rect x="74" y="88" width="28" height="8" fill="#ffd23f" opacity={0.78} />
        <Rect x="74" y="88" width="28" height="8" fill={`url(#tp${uid})`} />
      </G>
    </>
  );
}

/* 復古郵票：齒孔邊、紅色細框、小郵戳 */
const DOTS = Array.from({ length: 17 }, (_, i) => (i * 100) / 16);
function Stamp({ date }: { date?: string }) {
  const { tr } = useT();
  return (
    <>
      <Path d={ring(7, 7, 7, 7)} fill="#f7f0e1" fillRule="evenodd" />
      <G fill="#fff">
        {DOTS.map((p) => (
          <G key={p}>
            <Circle cx={p} cy="0" r="1.9" />
            <Circle cx={p} cy="100" r="1.9" />
            <Circle cx="0" cy={p} r="1.9" />
            <Circle cx="100" cy={p} r="1.9" />
          </G>
        ))}
      </G>
      <Rect x="4.6" y="4.6" width="90.8" height="90.8" fill="none" stroke="#c2372b" strokeOpacity={0.7} strokeWidth="0.45" />
      <Rect x="7" y="7" width="86" height="86" fill="none" stroke="rgba(23,35,49,0.18)" strokeWidth="0.4" />
      <G opacity={0.55} fill="none" stroke="#394657" strokeWidth="0.55" transform="rotate(-12 80 20)">
        <Circle cx="80" cy="20" r="9" />
        <Circle cx="80" cy="20" r="6.6" strokeWidth="0.35" />
        <Path d="M60 15 q3 -1.6 6 0 t6 0 M60 19 q3 -1.6 6 0 t6 0 M60 23 q3 -1.6 6 0 t6 0" />
        <SvgText x="80" y="18.6" textAnchor="middle" fontSize="2.6" fill="#394657" stroke="none" fontWeight="700" letterSpacing="0.3">
          PAIPAI
        </SvgText>
        <SvgText x="80" y="22.6" textAnchor="middle" fontSize="2.4" fill="#394657" stroke="none">
          {date ?? tr("social.paipaiPost")}
        </SvgText>
      </G>
    </>
  );
}
