import { memo, useEffect, useState } from "react";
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
import { Pause, Play, SkipForward } from "lucide-react-native";
import type { TaskSession } from "@paipai/core/types";
import { palette, radii, shadow } from "@/theme";
import { dur } from "@/theme/motion";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { ElapsedText } from "./ElapsedText";
import { EncourageLine } from "@/ui/EncourageLine";
import { PhotoImage } from "./PhotoImage";
import { PomoCountdown, PomodoroSheet, PomoStrip, usePomodoro } from "@/features/pomodoro";
import { ProgressRing } from "@/features/timer/ProgressRing";
import { RowingScene } from "@/features/timer/RowingScene";
import { useT } from "@/i18n";

/**
 * 計時中疊在方框上（docs/RN-UX.md §5.1）：相機照常開著（要拍抵達照）。
 * - 左上：出發照拍立得 72pt（-4°，每 8 秒輕晃一次）
 * - 右上：暫停／繼續
 * - 中間：進度環（每分鐘繞一圈、暫停時停住）裡面是任務名＋大大的經過時間（ElapsedText 只重繪自己）；下面每日一句（focus，salt＝session id）
 * - 下緣：划船場景（網頁 TimerScene 的移植：浪、起伏的小船、海豹划槳），暫停時停在當下
 * - compact（已經拍了抵達照、正在寫一句話）：只留頂部中間的小計時膠囊，不擋照片
 * - 番茄鐘（src/features/pomodoro）：大數字換成這一階段的倒數、下面一行「已專注」＋狀態膠囊（點開設定）；
 *   休息中右上的按鈕變「下一輪」。沒開番茄時，下面有一顆「🍅 番茄鐘」小膠囊可以打開。
 */
export const RunningOverlay = memo(function RunningOverlay({
  session,
  title,
  compact,
  offsetMs,
  onToggle,
  frameSize,
}: {
  session: TaskSession;
  title: string;
  compact: boolean;
  offsetMs: number;
  onToggle: () => void;
  /** 方框邊長（進度環與場景的大小） */
  frameSize: number;
}) {
  const { tr } = useT();
  const running = session.status === "running";
  const pomo = usePomodoro(session);
  const [pomoSheet, setPomoSheet] = useState(false);
  const pst = pomo.active ? pomo.state : null;
  const resting = !!pst && pst.phase !== "work";
  const ringSize = Math.round(Math.min(230, frameSize * 0.6));
  const bigFont = Math.round(Math.min(54, ringSize * 0.24));

  if (compact) {
    return (
      <Animated.View entering={FadeIn.duration(dur.fast)} exiting={FadeOut.duration(dur.instant)} pointerEvents="none" style={styles.compactWrap}>
        <View style={styles.compact}>
          <View style={[styles.dot, { backgroundColor: running ? palette.coral400 : "rgba(255,255,255,0.7)" }]} />
          <Text variant="callout" numberOfLines={1} style={styles.compactTitle}>
            {title} ·{" "}
          </Text>
          {pst ? (
            <PomoCountdown state={pst} session={session} offsetMs={pomo.offsetMs} style={styles.compactTime} />
          ) : (
            <ElapsedText session={session} offsetMs={offsetMs} style={styles.compactTime} />
          )}
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={FadeIn.duration(dur.slow)} exiting={FadeOut.duration(dur.fast)} style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.scrim]} />
      {session.startPhoto ? <StartPolaroid photo={session.startPhoto} id={session.id} /> : null}
      <PressableScale
        onPress={resting ? pomo.nextRound : onToggle}
        haptic={resting ? false : "light"}
        accessibilityLabel={resting ? tr("common.startNextRound") : running ? tr("camera.pauseTimer") : tr("common.keepTiming")}
        testID="camera-timer-toggle"
        style={[styles.toggle, resting && { backgroundColor: palette.sun400 }]}
      >
        {resting ? (
          <SkipForward size={16} color={palette.ink900} />
        ) : running ? (
          <Pause size={16} color={palette.white} fill={palette.white} />
        ) : (
          <Play size={16} color={palette.white} fill={palette.white} />
        )}
        <Text variant="caption" style={{ color: resting ? palette.ink900 : palette.white, fontWeight: "700" }}>
          {resting ? tr("camera.nextRound") : running ? tr("camera.pause") : tr("common.continue")}
        </Text>
      </PressableScale>

      {/* 下緣：划船場景 */}
      <View pointerEvents="none" style={styles.scene}>
        <RowingScene width={frameSize} running={running} sky={false} style={{ opacity: 0.95 }} />
      </View>

      <View style={[styles.center, { paddingBottom: frameSize * 0.2 }]} pointerEvents="box-none">
        <ProgressRing session={session} offsetMs={offsetMs} size={ringSize}>
          <View style={styles.status} pointerEvents="none">
            <Blink on={running} />
            <Text variant="caption" numberOfLines={1} style={[styles.onPhoto, { fontWeight: "700", maxWidth: ringSize * 0.66 }]}>
              {pst
                ? pst.phase === "work"
                  ? tr("camera.round", { title, round: pst.round, v: running ? "" : tr("camera.paused") })
                  : pst.phase === "break"
                    ? tr("camera.takeABreak", { title })
                    : tr("camera.breaksOver", { title })
                : running
                  ? tr("camera.onTheMove", { title })
                  : tr("camera.paused2", { title })}
            </Text>
          </View>
          {pst ? (
            <>
              <PomoCountdown state={pst} session={session} offsetMs={pomo.offsetMs} style={[styles.big, { fontSize: bigFont, lineHeight: bigFont * 1.15 }, styles.onPhoto]} />
              <View style={styles.pomoSub} pointerEvents="none">
                <Text variant="caption" style={[styles.onPhoto, { opacity: 0.85 }]}>
                  {tr("camera.focused")}{" "}
                </Text>
                <ElapsedText session={session} offsetMs={offsetMs} style={[styles.onPhoto, styles.pomoElapsed]} />
              </View>
            </>
          ) : (
            <ElapsedText session={session} offsetMs={offsetMs} style={[styles.big, { fontSize: bigFont, lineHeight: bigFont * 1.15 }, styles.onPhoto]} />
          )}
        </ProgressRing>
        {pst ? (
          <PomoStrip session={session} pomo={pomo} onSettings={() => setPomoSheet(true)} style={styles.line} />
        ) : (
          <>
            <EncourageLine ctx="focus" salt={session.id} tone="light" style={styles.line} />
            <PressableScale haptic="select" onPress={() => setPomoSheet(true)} style={styles.pomoChip} accessibilityLabel={tr("camera.pomodoro")} accessibilityHint={tr("camera.alternateFocusAndBreaks")} testID="camera-pomodoro">
              <Text variant="micro" style={{ color: palette.white }}>
                {tr("camera.pomodoro2")}
              </Text>
            </PressableScale>
          </>
        )}
      </View>
      <PomodoroSheet open={pomoSheet} onClose={() => setPomoSheet(false)} session={session} title={title} />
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
  const { tr } = useT();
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
    <Animated.View pointerEvents="none" style={[styles.polaroid, shadow("float", "#000"), style]} accessibilityLabel={tr("camera.departurePhoto")}>
      <PhotoImage photoRef={photo} id={`start-${id}`} style={styles.polaroidPhoto} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: "rgba(8,18,30,0.32)" },
  center: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center", paddingHorizontal: 20, paddingBottom: 8 },
  status: { flexDirection: "row", alignItems: "center", gap: 6, maxWidth: "80%" },
  dot: { width: 8, height: 8, borderRadius: 4 },
  onPhoto: { color: palette.white, textShadowColor: "rgba(0,0,0,0.35)", textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } },
  big: { fontWeight: "800", letterSpacing: -1, marginTop: 2 },
  line: { marginTop: 8, maxWidth: "92%" },
  scene: { position: "absolute", left: 0, right: 0, bottom: -2 },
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
  pomoSub: { flexDirection: "row", alignItems: "baseline", marginTop: -2 },
  pomoElapsed: { fontSize: 13, lineHeight: 18, fontWeight: "700" },
  pomoChip: { marginTop: 10, height: 28, paddingHorizontal: 12, borderRadius: radii.pill, justifyContent: "center", backgroundColor: "rgba(12,24,36,0.42)" },
  compactWrap: { position: "absolute", top: 14, left: 0, right: 0, alignItems: "center" },
  compact: { flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 14, borderRadius: radii.pill, backgroundColor: "rgba(12,24,36,0.55)", maxWidth: "62%" },
  compactTitle: { color: palette.white, fontWeight: "600", flexShrink: 1 },
  compactTime: { color: palette.white, fontSize: 17, lineHeight: 22, fontWeight: "800" },
});
