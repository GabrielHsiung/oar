import { memo, useEffect, useMemo, useRef } from "react";
import { Platform, StyleSheet, TextInput, View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { palette, shadow } from "@/theme";
import { dur, ease, spring } from "@/theme/motion";
import { Mascot } from "@/ui/Mascot";
import { Text } from "@/ui/Text";
import { WebCountUp } from "@/ui/WebCountUp";
import { PhotoImage } from "./PhotoImage";
import { useT } from "@/i18n";

export interface CelebrationData {
  key: string;
  startPhoto: string | null;
  endPhoto: string | null;
  minutes: number;
  /** 每日一句（finish）；空字串＝不顯示 */
  line: string;
}

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);
const HOLD = 2000;
const CONFETTI = 24;
const COLORS = [palette.sun400, palette.sea400, palette.leaf500, palette.coral400, palette.sea200, palette.sun100];

/**
 * 抵達慶祝（docs/RN-UX.md §5.10）：出發照＋抵達照兩張拍立得從方框飛出並排（spring.bouncy）、
 * 中間分鐘數滾動（CountUp 600ms，UI 執行緒）、海豹 clap、彩帶 24 顆；底下一行每日一句（finish）。
 * 整層 pointerEvents="none"，永遠不擋點擊；約 2 秒後自己淡出。減少動態：只留數字＋淡入淡出。
 * Success 觸感由呼叫端給（和動作結果同一刻）。
 */
export const Celebration = memo(function Celebration({ data, originY, onDone }: { data: CelebrationData; originY: number; onDone: () => void }) {
  const { tr } = useT();
  const reduce = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const show = useSharedValue(0);
  const fly = useSharedValue(0);
  const count = useSharedValue(0);
  const burst = useSharedValue(0);
  const target = Math.max(1, Math.round(data.minutes));
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    show.value = withTiming(1, { duration: dur.fast });
    fly.value = reduce ? withTiming(1, { duration: dur.fast }) : withSpring(1, spring.bouncy);
    count.value = withTiming(target, { duration: reduce ? 0 : 600, easing: Easing.out(Easing.cubic) });
    if (!reduce) burst.value = withTiming(1, { duration: dur.celebrate, easing: Easing.linear });
    const finish = () => doneRef.current();
    const exit = setTimeout(() => {
      show.value = withTiming(0, { duration: dur.base, easing: ease.exit }, (done) => {
        if (done) scheduleOnRN(finish);
      });
    }, HOLD);
    return () => clearTimeout(exit);
    // 只在新的一次慶祝開始時跑（父層重繪不重播）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.key]);

  const layer = useAnimatedStyle(() => ({ opacity: show.value }));
  const centerY = height * 0.38;
  const from = originY - centerY;
  const left = useAnimatedStyle(() => ({
    transform: [
      { translateY: from * (1 - fly.value) },
      { translateX: -62 * fly.value },
      { rotate: `${-7 * fly.value}deg` },
      { scale: 0.55 + 0.45 * fly.value },
    ],
  }));
  const right = useAnimatedStyle(() => ({
    transform: [
      { translateY: from * (1 - fly.value) },
      { translateX: 62 * fly.value },
      { rotate: `${6 * fly.value}deg` },
      { scale: 0.55 + 0.45 * fly.value },
    ],
  }));
  const countProps = useAnimatedProps(() => {
    const t = `${Math.round(count.value)}`;
    return { text: t, defaultValue: t } as Record<string, string>;
  });

  const pieces = useMemo(
    () =>
      Array.from({ length: CONFETTI }, (_, i) => {
        const a = (Math.PI * 2 * i) / CONFETTI + (i % 3) * 0.21;
        const v = 180 + ((i * 37) % 120);
        return { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 220, spin: ((i * 53) % 360) - 180, color: COLORS[i % COLORS.length], w: 6 + (i % 3) * 2, h: 10 + (i % 2) * 4 };
      }),
    [],
  );

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.layer, layer]} accessibilityLiveRegion="polite" accessibilityLabel={tr("camera.arrivedMinNiceWork", { target })}>
      <View style={[styles.stage, { top: centerY - 90 }]}>
        {!reduce && pieces.map((p, i) => <Piece key={i} p={p} t={burst} cx={width / 2} />)}
        <View style={styles.pair}>
          <Animated.View style={[styles.polaroid, shadow("float", "#000"), left]}>
            {data.startPhoto ? <PhotoImage photoRef={data.startPhoto} id={`cel-s-${data.key}`} style={styles.photo} /> : <View style={[styles.photo, { backgroundColor: palette.sun100 }]} />}
            <Text variant="micro" align="center" style={styles.cap}>
              {tr("common.setOff")}
            </Text>
          </Animated.View>
          <Animated.View style={[styles.polaroid, shadow("float", "#000"), right]}>
            {data.endPhoto ? <PhotoImage photoRef={data.endPhoto} id={`cel-e-${data.key}`} style={styles.photo} transition={0} /> : <View style={[styles.photo, { backgroundColor: palette.sea100 }]} />}
            <Text variant="micro" align="center" style={styles.cap}>
              {tr("common.arrived")}
            </Text>
          </Animated.View>
        </View>
      </View>

      <View style={[styles.copy, { top: centerY + 92 }]}>
        <Mascot mood="clap" size={64} />
        <View style={styles.numRow}>
          <Text style={styles.headline}>{tr("camera.arrived")}</Text>
          {Platform.OS === "web" ? (
            <WebCountUp value={target} animate={!reduce} format={(n) => `${Math.round(n)}`} style={[styles.headline, styles.num]} />
          ) : (
          <AnimatedTextInput editable={false} animatedProps={countProps} defaultValue={reduce ? `${target}` : "0"} style={[styles.headline, styles.num]} underlineColorAndroid="transparent" />
          )}
          <Text style={styles.headline}> {tr("camera.minNiceWork")}</Text>
        </View>
        {!!data.line && (
          <Text variant="callout" align="center" style={styles.line}>
            {data.line}
          </Text>
        )}
      </View>
    </Animated.View>
  );
});

function Piece({ p, t, cx }: { p: { vx: number; vy: number; spin: number; color: string; w: number; h: number }; t: SharedValue<number>; cx: number }) {
  const style = useAnimatedStyle(() => {
    const k = t.value;
    const s = k * 1.2;
    return {
      opacity: k === 0 ? 0 : 1 - Math.max(0, (k - 0.7) / 0.3),
      transform: [{ translateX: cx + p.vx * s }, { translateY: 90 + p.vy * s + 520 * s * s }, { rotate: `${p.spin * k * 3}deg` }],
    };
  });
  return <Animated.View style={[styles.piece, { width: p.w, height: p.h, backgroundColor: p.color }, style]} />;
}

const styles = StyleSheet.create({
  layer: { backgroundColor: "rgba(245,249,253,0.72)", zIndex: 50 },
  stage: { position: "absolute", left: 0, right: 0, height: 180 },
  pair: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  polaroid: { position: "absolute", width: 128, padding: 7, paddingBottom: 4, borderRadius: 12, backgroundColor: "#fffdf8" },
  photo: { width: 114, height: 114, borderRadius: 8 },
  cap: { color: palette.ink500, marginTop: 4, marginBottom: 2 },
  copy: { position: "absolute", left: 24, right: 24, alignItems: "center" },
  numRow: { flexDirection: "row", alignItems: "center", marginTop: 6 },
  headline: { fontSize: 22, lineHeight: 30, fontWeight: "800", color: palette.ink900 },
  num: { padding: 0, margin: 0, minWidth: 18, textAlign: "center", fontVariant: ["tabular-nums"], color: palette.sea600 },
  line: { color: palette.ink700, marginTop: 8, fontWeight: "600" },
  piece: { position: "absolute", left: 0, top: 0, borderRadius: 2 },
});
