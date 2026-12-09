import { memo, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Pause, Play } from "lucide-react-native";
import type { TaskSession } from "@paipai/core/types";
import { palette, radii, shadow } from "@/theme";
import { dur } from "@/theme/motion";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { ElapsedText } from "./ElapsedText";
import { EncourageLine } from "@/ui/EncourageLine";
import { PhotoImage } from "./PhotoImage";

/**
 * 計時中疊在方框上（docs/RN-UX.md §5.1）：相機照常開著（要拍抵達照）。
 * - 左上：出發照拍立得 72pt（-4°，每 8 秒輕晃一次）
 * - 右上：暫停／繼續
 * - 中間：任務名＋大大的經過時間（ElapsedText 只重繪自己）＋每日一句（focus，salt＝session id）
 * - compact（已經拍了抵達照、正在寫一句話）：只留頂部中間的小計時膠囊，不擋照片
 */
export const RunningOverlay = memo(function RunningOverlay({
  session,
  title,
  compact,
  offsetMs,
  onToggle,
}: {
  session: TaskSession;
  title: string;
  compact: boolean;
  offsetMs: number;
  onToggle: () => void;
}) {
  const running = session.status === "running";

  if (compact) {
    return (
      <Animated.View entering={FadeIn.duration(dur.fast)} exiting={FadeOut.duration(dur.instant)} pointerEvents="none" style={styles.compactWrap}>
        <View style={styles.compact}>
          <View style={[styles.dot, { backgroundColor: running ? palette.coral400 : "rgba(255,255,255,0.7)" }]} />
          <Text variant="callout" numberOfLines={1} style={styles.compactTitle}>
            {title} ·{" "}
          </Text>
          <ElapsedText session={session} offsetMs={offsetMs} style={styles.compactTime} />
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={FadeIn.duration(dur.slow)} exiting={FadeOut.duration(dur.fast)} style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.scrim]} />
      {session.startPhoto ? <StartPolaroid photo={session.startPhoto} id={session.id} /> : null}
      <PressableScale
        onPress={onToggle}
        haptic="light"
        accessibilityLabel={running ? "暫停計時" : "繼續計時"}
        style={styles.toggle}
      >
        {running ? <Pause size={16} color={palette.white} fill={palette.white} /> : <Play size={16} color={palette.white} fill={palette.white} />}
        <Text variant="caption" style={{ color: palette.white, fontWeight: "700" }}>
          {running ? "暫停" : "繼續"}
        </Text>
      </PressableScale>

      <View style={styles.center} pointerEvents="box-none">
        <View style={styles.status} pointerEvents="none">
          <Blink on={running} />
          <Text variant="callout" numberOfLines={1} style={[styles.onPhoto, { fontWeight: "600" }]}>
            {running ? `${title} · 前進中` : `${title} · 暫停中`}
          </Text>
        </View>
        <ElapsedText session={session} offsetMs={offsetMs} style={[styles.big, styles.onPhoto]} />
        <EncourageLine ctx="focus" salt={session.id} tone="light" style={styles.line} />
      </View>
    </Animated.View>
  );
});

/** 計時中的紅點：1.6 秒呼吸一次（暫停時靜止變白） */
function Blink({ on }: { on: boolean }) {
  const reduce = useReducedMotion();
  const o = useSharedValue(1);
  useEffect(() => {
    if (!on || reduce) {
      cancelAnimation(o);
      o.value = 1;
      return;
    }
    o.value = withRepeat(withSequence(withTiming(0.25, { duration: 800 }), withTiming(1, { duration: 800 })), -1);
    return () => cancelAnimation(o);
  }, [on, reduce, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[styles.dot, { backgroundColor: on ? palette.coral400 : "rgba(255,255,255,0.7)" }, style]} />;
}

/** 出發照拍立得：-4°，每 8 秒輕晃一下 */
function StartPolaroid({ photo, id }: { photo: string; id: string }) {
  const reduce = useReducedMotion();
  const r = useSharedValue(-4);
  useEffect(() => {
    if (reduce) return;
    const e = Easing.inOut(Easing.sin);
    r.value = withRepeat(
      withSequence(
        withDelay(8000, withTiming(-1, { duration: 160, easing: e })),
        withTiming(-7, { duration: 220, easing: e }),
        withTiming(-3, { duration: 180, easing: e }),
        withTiming(-4, { duration: 140, easing: e }),
      ),
      -1,
    );
    return () => cancelAnimation(r);
  }, [reduce, r]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }] }));
  return (
    <Animated.View pointerEvents="none" style={[styles.polaroid, shadow("float", "#000"), style]} accessibilityLabel="出發照">
      <PhotoImage photoRef={photo} id={`start-${id}`} style={styles.polaroidPhoto} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: "rgba(8,18,30,0.28)" },
  center: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center", paddingHorizontal: 20, paddingBottom: 8 },
  status: { flexDirection: "row", alignItems: "center", gap: 6, maxWidth: "80%" },
  dot: { width: 8, height: 8, borderRadius: 4 },
  onPhoto: { color: palette.white, textShadowColor: "rgba(0,0,0,0.35)", textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } },
  big: { fontSize: 60, lineHeight: 68, fontWeight: "800", letterSpacing: -1, marginTop: 2 },
  line: { marginTop: 10, maxWidth: "92%" },
  toggle: {
    position: "absolute",
    right: 14,
    top: 14,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(12,24,36,0.42)",
  },
  polaroid: { position: "absolute", left: 14, top: 14, width: 72, height: 84, padding: 5, paddingBottom: 13, borderRadius: 10, backgroundColor: "#fffdf8" },
  polaroidPhoto: { flex: 1, borderRadius: 6 },
  compactWrap: { position: "absolute", top: 14, left: 0, right: 0, alignItems: "center" },
  compact: { flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 14, borderRadius: radii.pill, backgroundColor: "rgba(12,24,36,0.55)", maxWidth: "62%" },
  compactTitle: { color: palette.white, fontWeight: "600", flexShrink: 1 },
  compactTime: { color: palette.white, fontSize: 17, lineHeight: 22, fontWeight: "800" },
});
