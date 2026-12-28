/**
 * 專注模式（全螢幕）：計時卡按「放大」進來。
 * 深色漸層底（休息時變綠）、依房間封面的大動畫（讀書會翻頁、跑步、划船…）、大圓環＋大數字、
 * 一句鼓勵、底部大大的暫停／抵達；番茄鐘時顯示第幾輪與跳過休息。螢幕不會自動關（專注時）。
 */
import { memo, useEffect, useMemo, useState } from "react";
import { Modal, StyleSheet, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { Minimize2, Pause, Play, SkipForward } from "lucide-react-native";
import type { CoverKey, Task, TaskSession } from "@paipai/core/types";
import { ElapsedText } from "@/features/camera/ElapsedText";
import { PomoCountdown, PomoModeSwitch, usePomodoro } from "@/features/pomodoro";
import { formatMinutes } from "@paipai/core/format";
import { palette } from "@/theme";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";
import { ProgressRing } from "./ProgressRing";
import { TimerScene } from "./TimerScene";

const LINES_ZH = ["一步一步，往目標前進", "專心這一段就好", "你正在變成想成為的人", "累了就深呼吸，再一下下", "大家也正在努力 💪"];
const LINES_EN = ["One step at a time", "Just focus on this stretch", "You're becoming who you want to be", "Breathe, then a little more", "Everyone's working on it too 💪"];

export const FocusMode = memo(function FocusMode({
  open,
  onClose,
  task,
  session,
  cover,
  todayMinutes,
  offsetMs,
  onPause,
  onResume,
  onArrive,
}: {
  open: boolean;
  onClose: () => void;
  task: Task;
  session: TaskSession;
  cover: CoverKey;
  todayMinutes: number;
  offsetMs: number;
  onPause: () => void;
  onResume: () => void;
  onArrive: () => void;
}) {
  const { tr, locale } = useT();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const pomo = usePomodoro(session);
  const pst = pomo.active ? pomo.state : null;
  const resting = !!pst && pst.phase !== "work";
  const paused = session.status === "paused";
  const running = session.status === "running" && !resting;

  // 每 20 秒換一句鼓勵
  const lines = locale === "zh-Hant" ? LINES_ZH : LINES_EN;
  const [li, setLi] = useState(0);
  useEffect(() => {
    if (!open) return;
    const id = setInterval(() => setLi((n) => (n + 1) % lines.length), 20_000);
    return () => clearInterval(id);
  }, [open, lines.length]);

  const sceneH = Math.min(170, height * 0.2);
  const ring = Math.min(width - 80, 270);
  const colors = useMemo(() => (resting ? ["#1f6b45", "#2f8a5a"] : ["#0b2540", "#123d66"]) as [string, string], [resting]);
  const status = pst
    ? pst.phase === "work"
      ? tr("roomTasks.round", { round: pst.round, v: paused ? tr("roomTasks.paused") : tr("roomTasks.focusing") })
      : pst.phase === "break"
        ? tr("roomTasks.onABreak")
        : tr("roomTasks.breaksOver")
    : paused
      ? tr("roomTasks.takingABreak")
      : tr("roomTasks.onTheMove");

  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose} statusBarTranslucent presentationStyle="fullScreen">
      <StatusBar style="light" />
      <LinearGradient colors={colors} style={StyleSheet.absoluteFill} />
      <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 20 }]} testID="focus-mode">
        <View style={styles.top}>
          <PressableScale onPress={onClose} haptic="light" style={styles.glassBtn} accessibilityLabel={tr("focus.exit")} testID="focus-exit">
            <Minimize2 size={20} color={palette.white} />
          </PressableScale>
          <Text variant="bodyStrong" style={styles.title} numberOfLines={1}>
            {task.title}
          </Text>
          <View style={{ width: 44 }} />
        </View>
        <View style={{ alignItems: "center", marginTop: 10 }}>
          <PomoModeSwitch taskId={task.id} session={session} dark />
        </View>

        <View style={styles.middle}>
          <Animated.View entering={FadeIn.duration(400)}>
            <TimerScene cover={cover} running={running} height={sceneH} />
          </Animated.View>
          <View style={{ marginTop: 14 }}>
            <ProgressRing session={session} offsetMs={offsetMs} size={ring} stroke={10} color={resting ? palette.sun400 : palette.white} track="rgba(255,255,255,0.16)">
              <View style={{ alignItems: "center" }}>
                <Text variant="callout" style={{ color: "rgba(255,255,255,0.85)", fontWeight: "700" }}>
                  {status}
                </Text>
                {pst ? (
                  <PomoCountdown state={pst} session={session} offsetMs={pomo.offsetMs} style={styles.big} />
                ) : (
                  <ElapsedText session={session} offsetMs={offsetMs} style={styles.big} />
                )}
                <View style={styles.pill}>
                  <Text variant="caption" style={{ color: "rgba(255,255,255,0.9)" }} tabular>
                    {tr("roomTasks.todaySoFar")} {formatMinutes(todayMinutes)}
                  </Text>
                </View>
              </View>
            </ProgressRing>
          </View>
          <Animated.View key={li} entering={FadeInDown.duration(500)}>
            <Text variant="callout" align="center" style={{ color: "rgba(255,255,255,0.75)", marginTop: 18 }}>
              {lines[li]}
            </Text>
          </Animated.View>
        </View>

        <View style={styles.bottom}>
          {resting ? (
            <PressableScale onPress={pomo.nextRound} haptic="light" style={[styles.wideBtn, { backgroundColor: palette.white }]} accessibilityLabel={tr("common.startNextRound")} testID="focus-next-round">
              <SkipForward size={20} color="#1f6b45" />
              <Text variant="bodyStrong" style={{ color: "#1f6b45" }}>
                {tr("common.startNextRound")}
              </Text>
            </PressableScale>
          ) : (
            <View style={styles.row}>
              <PressableScale onPress={paused ? onResume : onPause} haptic="light" style={[styles.round, { backgroundColor: "rgba(255,255,255,0.16)" }]} accessibilityLabel={paused ? tr("common.continue") : tr("roomTasks.pause")} testID="focus-pause">
                {paused ? <Play size={30} color="#fff" fill="#fff" style={{ marginLeft: 4 }} /> : <Pause size={30} color="#fff" fill="#fff" />}
              </PressableScale>
              <PressableScale
                onPress={() => {
                  onClose();
                  onArrive();
                }}
                haptic="medium"
                style={[styles.round, { backgroundColor: palette.coral400, width: 96, height: 96, borderRadius: 48 }]}
                accessibilityLabel={tr("common.arrived")}
                testID="focus-arrive"
              >
                <Text variant="headline" style={{ color: "#fff" }}>
                  {tr("common.arrived")}
                </Text>
              </PressableScale>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 20 },
  top: { flexDirection: "row", alignItems: "center", gap: 12 },
  glassBtn: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.15)" },
  title: { flex: 1, textAlign: "center", color: "rgba(255,255,255,0.9)", fontSize: 17 },
  middle: { flex: 1, alignItems: "center", justifyContent: "center" },
  big: { color: "#fff", fontSize: 56, lineHeight: 64, fontWeight: "800", marginTop: 4 },
  pill: { marginTop: 8, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.15)" },
  bottom: { alignItems: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 36 },
  round: { width: 80, height: 80, borderRadius: 40, alignItems: "center", justifyContent: "center" },
  wideBtn: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", height: 60, paddingHorizontal: 28, borderRadius: 30 },
});
