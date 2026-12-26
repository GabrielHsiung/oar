/**
 * 番茄鐘的畫面零件：
 * - <PomoCountdown>：倒數數字（只重繪自己；在秒的邊界更新，休息中計時器暫停也照樣倒數）
 * - <PomoModeSwitch>：「一般｜番茄」小切換（任務卡右上；切換不開始、不重置，RN-UX §6.3）
 * - <PomoStrip>：計時中卡片／相機疊層上的一行狀態「🍅 第 2 輪・剩 12:30」＋「下一輪」按鈕，點一下開設定
 * - <PomodoroSheet>：設定面板（模式、橫向轉盤選專注／休息分鐘、自動開始下一輪、這一輪重來）
 */
import { memo, useEffect, useMemo, useState } from "react";
import { StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import Animated, { FadeIn, FadeOut, LinearTransition, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { RotateCcw, SkipForward } from "lucide-react-native";
import type { TaskSession } from "@paipai/core/types";
import { Switch } from "@/features/settings/Switch";
import { palette, radii, useTheme } from "@/theme";
import { dur, ease } from "@/theme/motion";
import { Button } from "@/ui/Button";
import { PressableScale } from "@/ui/PressableScale";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { BREAK_RANGE, WORK_RANGE, formatCountdown, pomoLabel, pomoTimes, type PomoMode, type PomoState } from "./model";
import { readTaskMode, usePomoVersion, writeTaskMode } from "./store";
import { usePomodoro, type Pomodoro } from "./usePomodoro";
import { WheelPicker } from "./WheelPicker";
import { useLocale, useT } from "@/i18n";
import { usePlan } from "@/features/settings/hooks";
import { PlusLockedSheet } from "@/features/room/PlusSheets";

const TOMATO = palette.coral400;

/** 每秒（對齊秒的邊界）重繪一次；paused＝不跑 */
function useSecondTick(on: boolean, phaseKey: string) {
  const [, set] = useState(0);
  useEffect(() => {
    if (!on) return;
    let t: ReturnType<typeof setTimeout>;
    const loop = () => {
      t = setTimeout(
        () => {
          set((n) => n + 1);
          loop();
        },
        1000 - (Date.now() % 1000) + 8,
      );
    };
    loop();
    return () => clearTimeout(t);
  }, [on, phaseKey]);
}

/** 倒數數字（專注剩多少／休息剩多少） */
export const PomoCountdown = memo(function PomoCountdown({
  state,
  session,
  offsetMs,
  style,
}: {
  state: PomoState;
  session: TaskSession;
  offsetMs: number;
  style?: StyleProp<TextStyle>;
}) {
  useLocale();
  const ticking = state.phase === "break" || (state.phase === "work" && session.status === "running");
  useSecondTick(ticking, `${state.phase}:${state.round}`);
  const t = pomoTimes(state, session, Date.now() + offsetMs);
  const text = state.phase === "ready" ? "00:00" : formatCountdown(state.phase === "work" ? t.workLeft : t.breakLeft);
  return (
    <Text tabular accessibilityRole="timer" accessibilityLabel={pomoLabel(state, t)} style={style}>
      {text}
    </Text>
  );
});

/** 小圓環：這一階段過了多少（UI 執行緒動，每秒補一次目標值） */
export const PomoRing = memo(function PomoRing({ state, session, offsetMs, size = 22, color = TOMATO, track = "rgba(255,255,255,0.25)" }: { state: PomoState; session: TaskSession; offsetMs: number; size?: number; color?: string; track?: string }) {
  useLocale();
  const ticking = state.phase === "break" || (state.phase === "work" && session.status === "running");
  useSecondTick(ticking, `${state.phase}:${state.round}`);
  const reduce = useReducedMotion();
  const ratio = pomoTimes(state, session, Date.now() + offsetMs).ratio;
  const stroke = Math.max(2.5, size / 8);
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const p = useSharedValue(ratio);
  useEffect(() => {
    p.value = reduce ? ratio : withTiming(ratio, { duration: 900, easing: ease.standard });
  }, [ratio, reduce, p]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - p.value) }));
  return (
    <Svg width={size} height={size} style={{ transform: [{ rotate: "-90deg" }] }}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
      <AnimatedCircle cx={size / 2} cy={size / 2} r={r} stroke={state.phase === "work" ? color : palette.leaf500} strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={len} animatedProps={props} />
    </Svg>
  );
});
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** 「一般｜番茄」：計時中改這段計時，沒在計時就記成這個任務下次的模式 */
export const PomoModeSwitch = memo(function PomoModeSwitch({ taskId, session, dark }: { taskId: string; session: TaskSession | null; dark?: boolean }) {
  const { tr } = useT();
  const { c } = useTheme();
  usePomoVersion();
  const pomo = usePomodoro(session);
  const mode: PomoMode = session ? (pomo.state?.mode ?? "free") : readTaskMode(taskId);
  const { isPlus } = usePlan();
  const [locked, setLocked] = useState(false);
  const set = (m: PomoMode) => {
    if (m === mode) return;
    // 番茄鐘是 Plus（已經在用的照常可以切回一般）
    if (m === "pomo" && !isPlus) return setLocked(true);
    if (session) pomo.setMode(m);
    else writeTaskMode(taskId, m);
  };
  const bg = dark ? "rgba(255,255,255,0.12)" : c.surfaceMuted;
  return (
    <View style={[styles.switch, { backgroundColor: bg }]} accessibilityRole="radiogroup" accessibilityLabel={tr("pomodoro.timerMode")}>
      <PlusLockedSheet open={locked} onClose={() => setLocked(false)} title={tr("pomodoro.plusTitle")} line={tr("pomodoro.plusLine")} />
      {(["free", "pomo"] as const).map((m) => {
        const on = m === mode;
        return (
          <PressableScale
            key={m}
            haptic={on ? false : "select"}
            scaleTo={0.94}
            onPress={() => set(m)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={m === "free" ? tr("pomodoro.regularTimer") : tr("pomodoro.pomodoro")}
            style={[styles.switchItem, on && { backgroundColor: m === "pomo" ? TOMATO : dark ? "rgba(255,255,255,0.9)" : c.surface }]}
          >
            <Text variant="micro" style={{ color: on ? (m === "pomo" ? "#fff" : palette.ink900) : dark ? "rgba(255,255,255,0.75)" : c.textMuted, fontWeight: on ? "800" : "600" }}>
              {m === "free" ? tr("pomodoro.regular") : tr("pomodoro.pomodoro2")}
              {m === "pomo" && !isPlus ? " ✨" : ""}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
});

/**
 * 一行狀態＋主動作：
 * 專注中「🍅 第 2 輪・剩 12:30」；休息中「☕ 休息 03:12」＋「跳過休息」；休息結束「休息結束了」＋「下一輪」。
 * 點左邊 → 設定面板。tone dark＝深色卡片／相機上。
 */
export const PomoStrip = memo(function PomoStrip({
  session,
  pomo,
  tone = "dark",
  onSettings,
  style,
}: {
  session: TaskSession;
  pomo: Pomodoro;
  tone?: "dark" | "light";
  onSettings: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const st = pomo.state;
  if (!st || !pomo.active) return null;
  const dark = tone === "dark";
  const fg = dark ? "#fff" : c.text;
  const sub = dark ? "rgba(255,255,255,0.72)" : c.textMuted;
  const resting = st.phase !== "work";
  return (
    <Animated.View entering={FadeIn.duration(dur.fast)} exiting={FadeOut.duration(dur.instant)} layout={LinearTransition.duration(dur.base)} style={[styles.strip, { backgroundColor: dark ? "rgba(12,24,36,0.5)" : c.surfaceMuted }, style]}>
      <PressableScale haptic="select" scaleTo={0.97} onPress={onSettings} style={styles.stripMain} accessibilityLabel={tr("pomodoro.pomodoroSettings")} accessibilityHint={tr("pomodoro.adjustFocusAndBreakTime")}>
        <PomoRing state={st} session={session} offsetMs={pomo.offsetMs} track={dark ? "rgba(255,255,255,0.25)" : c.line} />
        <Text variant="caption" numberOfLines={1} style={{ color: sub, fontWeight: "700" }}>
          {st.phase === "work" ? tr("pomodoro.round", { round: st.round }) : st.phase === "break" ? tr("pomodoro.break") : tr("pomodoro.breaksOver")}
        </Text>
        {st.phase !== "ready" && <PomoCountdown state={st} session={session} offsetMs={pomo.offsetMs} style={{ color: fg, fontSize: 15, lineHeight: 20, fontWeight: "800" }} />}
      </PressableScale>
      {resting && (
        <PressableScale haptic={false} scaleTo={0.94} onPress={pomo.nextRound} style={[styles.stripBtn, { backgroundColor: st.phase === "ready" ? palette.sun400 : dark ? "rgba(255,255,255,0.16)" : c.surface }]} accessibilityLabel={st.phase === "ready" ? tr("common.startNextRound") : tr("pomodoro.skipTheBreakAndStart")}>
          {st.phase === "ready" ? null : <SkipForward size={14} color={fg} />}
          <Text variant="micro" style={{ color: st.phase === "ready" ? palette.ink900 : fg, fontWeight: "800" }}>
            {st.phase === "ready" ? tr("pomodoro.nextRound") : tr("pomodoro.skip")}
          </Text>
        </PressableScale>
      )}
    </Animated.View>
  );
});

/** 設定面板：模式、專注／休息分鐘（橫向轉盤）、自動開始、這一輪重來 */
export const PomodoroSheet = memo(function PomodoroSheet({ open, onClose, session, title }: { open: boolean; onClose: () => void; session: TaskSession | null; title?: string }) {
  const { tr } = useT();
  const { c } = useTheme();
  const pomo = usePomodoro(session);
  const st = pomo.state;
  const active = pomo.active;
  const work = st?.work ?? WORK_RANGE.min;
  const brk = st?.brk ?? BREAK_RANGE.min;
  const summary = useMemo(() => (st ? tr("pomodoro.focusMinBreakMin", { work: st.work, brk: st.brk, v: st.auto ? tr("pomodoro.thenTheNextRoundStarts") : "" }) : ""), [st, tr]);
  if (!session || !st) return null;

  return (
    <Sheet open={open} onClose={onClose} horizontalContent>
      <View style={styles.sheetHead}>
        <View style={{ flex: 1 }}>
          <Text variant="headline">{tr("pomodoro.pomodoro")}</Text>
          <Text variant="caption" color="textMuted" numberOfLines={1}>
            {title ? tr("pomodoro.titlePrefix", { title }) : ""}
            {summary}
          </Text>
        </View>
        <PomoModeSwitch taskId={session.taskId} session={session} />
      </View>

      {active && (
        <Animated.View entering={FadeIn.duration(dur.fast)} style={[styles.now, { backgroundColor: st.phase === "work" ? palette.coral100 : palette.leaf50 }]}>
          <PomoRing state={st} session={session} offsetMs={pomo.offsetMs} size={56} track={c.surface} />
          <View style={{ flex: 1 }}>
            <Text variant="caption" color="textMuted" style={{ fontWeight: "700" }}>
              {st.phase === "work" ? tr("pomodoro.roundFocusing", { round: st.round, v: session.status === "paused" ? tr("pomodoro.paused") : "" }) : st.phase === "break" ? tr("pomodoro.onABreakTimersPaused") : tr("pomodoro.breaksOver")}
            </Text>
            <PomoCountdown state={st} session={session} offsetMs={pomo.offsetMs} style={{ fontSize: 30, lineHeight: 36, fontWeight: "800", color: c.text }} />
          </View>
          {st.phase === "work" ? (
            <PressableScale haptic={false} onPress={pomo.resetRound} style={[styles.round, { backgroundColor: c.surface }]} accessibilityLabel={tr("pomodoro.restartThisRound")}>
              <RotateCcw size={18} color={c.text} />
            </PressableScale>
          ) : (
            <PressableScale haptic={false} onPress={pomo.nextRound} style={[styles.round, { backgroundColor: palette.sun400 }]} accessibilityLabel={tr("common.startNextRound")}>
              <SkipForward size={18} color={palette.ink900} />
            </PressableScale>
          )}
        </Animated.View>
      )}

      <Text variant="caption" color="textMuted" style={styles.label}>
        {tr("pomodoro.focusMinutes")}
      </Text>
      <WheelPicker min={WORK_RANGE.min} max={WORK_RANGE.max} value={work} onChange={pomo.setWork} label={tr("pomodoro.focusTime")} unit={tr("common.min")} />
      <Text variant="caption" color="textMuted" style={styles.label}>
        {tr("pomodoro.breakMinutes")}
      </Text>
      <WheelPicker min={BREAK_RANGE.min} max={BREAK_RANGE.max} value={brk} onChange={pomo.setBreak} label={tr("pomodoro.breakTime")} unit={tr("common.min")} />

      <PressableScale haptic="select" scaleTo={0.98} onPress={() => pomo.setAuto(!st.auto)} style={[styles.autoRow, { backgroundColor: c.surfaceMuted }]} accessibilityRole="switch" accessibilityState={{ checked: st.auto }} accessibilityLabel={tr("pomodoro.startTheNextRoundAutomatically")}>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" style={{ fontSize: 15 }}>
            {tr("pomodoro.startTheNextRoundAutomatically")}
          </Text>
          <Text variant="caption" color="textMuted">
            {st.auto ? tr("pomodoro.noNeedToComeBack") : tr("pomodoro.wellRemindYouAfterThe")}
          </Text>
        </View>
        <Switch on={st.auto} />
      </PressableScale>

      <Text variant="micro" color="textFaint" style={{ marginTop: 12, fontWeight: "500" }}>
        {tr("pomodoro.youllGetANotificationWhen")}
      </Text>
      {!active && <Button title={tr("pomodoro.useThePomodoroTimer")} onPress={() => pomo.setMode("pomo")} style={{ marginTop: 14 }} />}
    </Sheet>
  );
});

const styles = StyleSheet.create({
  switch: { flexDirection: "row", borderRadius: radii.pill, padding: 3, gap: 2 },
  switchItem: { height: 26, paddingHorizontal: 10, borderRadius: radii.pill, alignItems: "center", justifyContent: "center" },
  strip: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: radii.pill, paddingLeft: 6, paddingRight: 4, height: 36, alignSelf: "center" },
  stripMain: { flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingRight: 6 },
  stripBtn: { flexDirection: "row", alignItems: "center", gap: 3, height: 28, paddingHorizontal: 10, borderRadius: radii.pill },
  sheetHead: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 12 },
  now: { flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: radii.lg, marginBottom: 4 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  label: { fontWeight: "700", marginTop: 14, marginBottom: 6 },
  autoRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: radii.lg, marginTop: 16 },
});
