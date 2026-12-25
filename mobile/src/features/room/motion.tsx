/**
 * 房間畫面的小動效（全部在 UI 執行緒）：
 * - CountUp：數字從 0 滾到目標（600ms，只在第一次出現／數字變大時）；減少動態時直接顯示
 * - Confetti：24 顆彩帶（1.2s），pointerEvents none、不擋任何操作；減少動態時不撒
 * - useFirstAppear：列表依序浮現只做第一次（RN-UX §3.1）
 */
import { memo, useEffect, useMemo, useRef } from "react";
import { Platform, StyleSheet, TextInput, View, useWindowDimensions, type StyleProp, type TextStyle } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { palette, type as typeScale, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { WebCountUp } from "@/ui/WebCountUp";

const AnimatedInput = Animated.createAnimatedComponent(TextInput);

function fmt(n: number, decimals: number) {
  "worklet";
  const v = decimals ? Math.round(n * 10 ** decimals) / 10 ** decimals : Math.round(n);
  const s = decimals ? v.toFixed(decimals) : String(v);
  // 千分位
  const [i, d] = s.split(".");
  const withSep = i.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return d ? `${withSep}.${d}` : withSep;
}

export const CountUp = memo(function CountUp({
  value,
  decimals = 0,
  style,
  suffix = "",
}: {
  value: number;
  decimals?: number;
  style?: StyleProp<TextStyle>;
  suffix?: string;
}) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const v = useSharedValue(reduce ? value : 0);
  useEffect(() => {
    v.value = reduce ? value : withTiming(value, { duration: 600, easing: Easing.out(Easing.cubic) });
  }, [value, reduce, v]);
  const props = useAnimatedProps(() => {
    const text = `${fmt(v.value, decimals)}${suffix}`;
    return { text, defaultValue: text } as unknown as Record<string, string>;
  });
  const initial = `${fmt(reduce ? value : 0, decimals)}${suffix}`;
  if (Platform.OS === "web") {
    // 網頁版：react-native-web 的 TextInput 不吃 animatedProps 的 text（見 ui/WebCountUp）
    return (
      <WebCountUp
        value={value}
        animate={!reduce}
        format={(n) => `${fmt(n, decimals)}${suffix}`}
        style={[typeScale.title, { color: c.text, fontVariant: ["tabular-nums"] }, style]}
      />
    );
  }
  return (
    <AnimatedInput
      editable={false}
      underlineColorAndroid="transparent"
      defaultValue={initial}
      animatedProps={props}
      accessibilityLabel={`${fmt(value, decimals)}${suffix}`}
      style={[typeScale.title, { color: c.text, padding: 0, margin: 0, fontVariant: ["tabular-nums"] }, style]}
    />
  );
});

const CONFETTI_COLORS = [palette.sun400, palette.sea400, palette.leaf300, palette.coral400, palette.sea200, palette.sun100];

function Piece({ i, w, h }: { i: number; w: number; h: number }) {
  const seed = useMemo(() => {
    const r = (k: number) => {
      const x = Math.sin((i + 1) * 9301 + k * 49297) * 233280;
      return x - Math.floor(x);
    };
    return { x: r(1) * w, dx: (r(2) - 0.5) * 120, delay: r(3) * 220, rot: (r(4) - 0.5) * 720, size: 6 + r(5) * 6, color: CONFETTI_COLORS[i % CONFETTI_COLORS.length] };
  }, [i, w]);
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(seed.delay, withTiming(1, { duration: dur.celebrate - seed.delay, easing: Easing.out(Easing.quad) }));
  }, [t, seed.delay]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value < 0.8 ? 1 : (1 - t.value) * 5,
    transform: [
      { translateX: seed.x + seed.dx * t.value },
      { translateY: -20 + t.value * h * 0.75 },
      { rotate: `${seed.rot * t.value}deg` },
    ],
  }));
  return <Animated.View style={[styles.piece, { width: seed.size, height: seed.size * 1.6, backgroundColor: seed.color }, style]} />;
}

/** 彩帶：key 換了就重撒一次 */
export const Confetti = memo(function Confetti({ count = 24 }: { count?: number }) {
  const reduce = useReducedMotion();
  const { width, height } = useWindowDimensions();
  if (reduce) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: count }, (_, i) => (
        <Piece key={i} i={i} w={width} h={height} />
      ))}
    </View>
  );
});

/** 第一次出現才做依序浮現：回傳「這一項要不要做進場動畫」 */
export function useFirstAppear(ms = 900) {
  const first = useRef(true);
  useEffect(() => {
    const t = setTimeout(() => (first.current = false), ms);
    return () => clearTimeout(t);
  }, [ms]);
  return first;
}

const styles = StyleSheet.create({ piece: { position: "absolute", top: 0, left: 0, borderRadius: 2 } });
