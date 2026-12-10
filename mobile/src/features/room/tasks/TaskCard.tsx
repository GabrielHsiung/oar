/**
 * 任務卡（RN-UX §6.3），依類型：
 * - 時間：今天累積＋大圓鈕「開始」（不拍照也能開始；相機頁同步顯示計時中）；計時中卡片變深色、跳秒、暫停／抵達
 * - 數量：大數字＋「＋1」；點數字直接輸入（不用按 29 下）
 * - 打勾：大勾勾（spring.bouncy＋Success）
 * - 清單：項目列（點圈勾選）；每日計畫的項目顯示日期；「＋ 新增項目」在列表尾；項目「⋯」改名／改日期／刪除
 * - 自由：「寫下今天做了什麼」
 * - 時間型右上「一般｜🍅 番茄」：切換不開始、不重置（v10 #2）；番茄中大數字是這一階段的倒數，下面一列可以開設定／跳過休息
 * 每張卡「⋯」：編輯、只有這天、複製到某天、刪除。今天的紀錄列在卡片下面，刪紀錄＝立刻藏起來＋5 秒復原。
 */
import { memo, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn, LinearTransition, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring } from "react-native-reanimated";
import { Check, Ellipsis, Lock, Pause, Play, Plus, SkipForward, X } from "lucide-react-native";
import { todayKey } from "@paipai/core/dates";
import { formatAmount, formatMinutes, formatNumber } from "@paipai/core/format";
import { scheduleLabel, type TaskDayProgress } from "@paipai/core/selectors";
import type { ChecklistItem, ID, Task, TaskRecord, TaskSession } from "@paipai/core/types";
import { ElapsedText } from "@/features/camera/ElapsedText";
import { PomoCountdown, PomodoroSheet, PomoModeSwitch, PomoStrip, usePomodoro } from "@/features/pomodoro";
import { haptics } from "@/lib/haptics";
import { palette, radii, shadow, useTheme } from "@/theme";
import { dur, spring } from "@/theme/motion";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { shortDate } from "./schedule";

export interface TaskCardHandlers {
  start: (task: Task) => void;
  pause: () => void;
  resume: () => void;
  finish: (task: Task) => void;
  plusOne: (task: Task) => void;
  number: (task: Task, mode: "amount" | "cumulative" | "minutes", current?: number) => void;
  check: (task: Task) => void;
  toggleItem: (task: Task, item: ChecklistItem, daily: boolean) => void;
  addItem: (task: Task, daily: boolean) => void;
  itemMenu: (item: ChecklistItem) => void;
  note: (task: Task) => void;
  menu: (task: Task) => void;
  deleteRecord: (record: TaskRecord, task: Task) => void;
}

export interface TaskCardModel {
  task: Task;
  progress: TaskDayProgress;
  /** 我的計時在這個任務上 */
  session: TaskSession | null;
  /** 我有其他任務在計時 */
  busyElsewhere: boolean;
  daily: boolean;
  plan: boolean;
  readOnly: boolean;
  future: boolean;
  canEdit: boolean;
  canEditItem: (item: ChecklistItem) => boolean;
  me: ID;
  date: string;
  hiddenRecords: ReadonlySet<ID>;
  /** 做到第幾（累計型） */
  cumulative: number;
}

export const TaskCard = memo(function TaskCard({ m, h, accent, offsetMs, stateRef }: { m: TaskCardModel; h: TaskCardHandlers; accent: string; offsetMs: number; stateRef: { itemDone: (item: ChecklistItem) => boolean } }) {
  const { c } = useTheme();
  const { task, progress: p } = m;
  const running = !!m.session;
  const dark = running;
  const fg = dark ? "#fff" : c.text;
  const muted = dark ? "rgba(255,255,255,0.7)" : c.textMuted;
  const kind = task.simpleCheck && task.trackingType !== "free" ? "check" : task.trackingType;
  const records = p.records.filter((r) => !m.hiddenRecords.has(r.id));

  const sub = [
    task.ownerId === null ? "大家的" : task.isPrivate ? "🔒 只有我" : null,
    task.onlyDate ? (task.onlyDate === todayKey() ? "今天就好" : `${shortDate(task.onlyDate)} 這天`) : scheduleLabel(task) !== "每天" ? scheduleLabel(task) : null,
    task.countsTowardRoom ? "算進共同進度" : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Animated.View
      layout={LinearTransition.duration(dur.base)}
      style={[styles.card, { backgroundColor: dark ? palette.ink900 : c.surface }, shadow("card", c.shadow), p.done && !dark && { borderColor: palette.leaf300, borderWidth: 1.5 }]}
    >
      <View style={styles.head}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="bodyStrong" numberOfLines={2} style={{ color: fg, fontSize: 17 }}>
            {task.title}
            {p.done ? "  ✅" : ""}
          </Text>
          {!!sub && (
            <Text variant="caption" style={{ color: muted, marginTop: 1 }} numberOfLines={1}>
              {sub}
            </Text>
          )}
        </View>
        {kind === "time" && !m.readOnly && !m.future && !m.busyElsewhere && <PomoModeSwitch taskId={task.id} session={m.session} dark={dark} />}
        <PressableScale haptic="select" onPress={() => h.menu(task)} hitSlop={10} accessibilityLabel={`${task.title} 更多`} style={styles.more}>
          <Ellipsis size={20} color={muted} />
        </PressableScale>
      </View>

      {kind === "time" && <TimeBody m={m} h={h} accent={accent} offsetMs={offsetMs} fg={fg} muted={muted} />}
      {kind === "quantity" && <QuantityBody m={m} h={h} accent={accent} />}
      {kind === "check" && <CheckBody m={m} h={h} />}
      {kind === "checklist" && <ChecklistBody m={m} h={h} accent={accent} itemDone={stateRef.itemDone} />}
      {kind === "free" && (
        <PressableScale disabled={m.readOnly} onPress={() => h.note(task)} haptic="light" scaleTo={0.98} style={[styles.freeBtn, { backgroundColor: c.surfaceMuted }]} accessibilityLabel="寫下今天做了什麼">
          <Text variant="callout" color="textMuted">
            ✍️ 寫下{m.date === todayKey() ? "今天" : "這天"}做了什麼
          </Text>
        </PressableScale>
      )}

      {records.length > 0 && kind !== "check" && (
        <View style={[styles.records, { borderTopColor: dark ? "rgba(255,255,255,0.12)" : c.line }]}>
          {records.slice(0, 6).map((r) => (
            <Animated.View key={r.id} entering={FadeIn.duration(dur.fast)} style={styles.recordRow}>
              <Text variant="caption" style={{ color: muted, flex: 1 }} numberOfLines={2}>
                {task.trackingType === "time" ? formatMinutes(r.value) : task.trackingType === "free" ? "" : formatAmount(r.value, task.unit)}
                {r.note ? `${task.trackingType === "free" ? "" : " · "}${r.note}` : ""}
                {r.recordSource === "timer" ? " ⏱️" : ""}
              </Text>
              {!m.readOnly && (
                <PressableScale haptic="select" hitSlop={10} onPress={() => h.deleteRecord(r, task)} accessibilityLabel="刪除這筆紀錄">
                  <X size={16} color={muted} />
                </PressableScale>
              )}
            </Animated.View>
          ))}
        </View>
      )}
    </Animated.View>
  );
});

function RoundButton({ onPress, color, label, children, size = 64, disabled }: { onPress: () => void; color: string; label: string; children: React.ReactNode; size?: number; disabled?: boolean }) {
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      haptic={false}
      scaleTo={0.92}
      accessibilityLabel={label}
      style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: "center", justifyContent: "center" }, shadow("card", color)]}
    >
      {children}
    </PressableScale>
  );
}

function TimeBody({ m, h, accent, offsetMs, fg, muted }: { m: TaskCardModel; h: TaskCardHandlers; accent: string; offsetMs: number; fg: string; muted: string }) {
  const { c } = useTheme();
  const { task, progress: p, session } = m;
  const target = p.target;
  if (session) return <RunningTime m={m} h={h} session={session} offsetMs={offsetMs} fg={fg} muted={muted} />;
  const ratio = target > 0 ? Math.min(1, p.value / target) : 0;
  return (
    <View style={styles.timeRow}>
      <View style={{ flex: 1 }}>
        <Text variant="headline" tabular style={{ color: fg }}>
          {formatMinutes(p.value)}
          {target > 0 && <Text variant="callout" style={{ color: muted }}>{` / ${formatMinutes(target)}`}</Text>}
        </Text>
        {target > 0 && <Bar ratio={ratio} color={p.done ? palette.leaf500 : accent} />}
        {!m.readOnly && (
          <PressableScale haptic="select" onPress={() => h.number(task, "minutes")} hitSlop={8} style={{ alignSelf: "flex-start", marginTop: 8 }} accessibilityLabel="補登時間">
            <Text variant="caption" style={{ color: accent, fontWeight: "700" }}>
              ＋ 補登時間
            </Text>
          </PressableScale>
        )}
      </View>
      {!m.readOnly && (
        <RoundButton onPress={() => h.start(task)} color={m.busyElsewhere ? c.textFaint : palette.sun400} label={m.busyElsewhere ? "還有其他任務在計時" : "開始"}>
          {m.busyElsewhere ? <Lock size={22} color="#fff" /> : <Play size={26} color={palette.ink900} fill={palette.ink900} style={{ marginLeft: 3 }} />}
        </RoundButton>
      )}
    </View>
  );
}

/** 計時中（一般或番茄）：番茄時大數字＝這一階段的倒數，下面一列看輪數、開設定、跳過休息 */
function RunningTime({ m, h, session, offsetMs, fg, muted }: { m: TaskCardModel; h: TaskCardHandlers; session: TaskSession; offsetMs: number; fg: string; muted: string }) {
  const { task, progress: p } = m;
  const pomo = usePomodoro(session);
  const [sheet, setSheet] = useState(false);
  const pst = pomo.active ? pomo.state : null;
  const resting = !!pst && pst.phase !== "work";
  const paused = session.status === "paused";
  const big = { color: fg, fontSize: 34, lineHeight: 40, fontWeight: "800" as const };
  return (
    <View>
      <View style={styles.timeRow}>
        <View style={{ flex: 1 }}>
          <Text variant="micro" style={{ color: resting ? palette.leaf300 : paused ? palette.sun400 : palette.coral400 }}>
            {pst ? (pst.phase === "work" ? `🍅 第 ${pst.round} 輪${paused ? "・暫停" : "・專注中"}` : pst.phase === "break" ? "☕ 休息中" : "休息結束了") : paused ? "⏸ 休息一下" : "● 前進中"}
          </Text>
          {pst ? <PomoCountdown state={pst} session={session} offsetMs={pomo.offsetMs} style={big} /> : <ElapsedText session={session} offsetMs={offsetMs} style={big} />}
          <Text variant="caption" style={{ color: muted }}>
            {pst ? "已專注 " : ""}
            {pst ? <ElapsedText session={session} offsetMs={offsetMs} style={{ color: muted, fontSize: 13, lineHeight: 18 }} /> : null}
            {pst ? " · " : ""}今天已累積 {formatMinutes(p.value)}
          </Text>
        </View>
        {resting ? (
          <PressableScale onPress={pomo.nextRound} haptic={false} style={[styles.smallRound, { backgroundColor: palette.sun400 }]} accessibilityLabel="開始下一輪">
            <SkipForward size={20} color={palette.ink900} />
          </PressableScale>
        ) : (
          <PressableScale onPress={paused ? h.resume : h.pause} haptic="light" style={[styles.smallRound, { backgroundColor: "rgba(255,255,255,0.14)" }]} accessibilityLabel={paused ? "繼續" : "暫停"}>
            {paused ? <Play size={20} color="#fff" fill="#fff" /> : <Pause size={20} color="#fff" fill="#fff" />}
          </PressableScale>
        )}
        <RoundButton onPress={() => h.finish(task)} color={palette.coral400} label="抵達">
          <Text variant="bodyStrong" style={{ color: "#fff" }}>
            抵達
          </Text>
        </RoundButton>
      </View>
      {pst && <PomoStrip session={session} pomo={pomo} onSettings={() => setSheet(true)} style={{ alignSelf: "flex-start", marginTop: 10 }} />}
      <PomodoroSheet open={sheet} onClose={() => setSheet(false)} session={session} title={task.title} />
    </View>
  );
}

function Bar({ ratio, color }: { ratio: number; color: string }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const w = useSharedValue(reduce ? ratio : 0);
  useEffect(() => {
    w.value = reduce ? ratio : withSpring(ratio, spring.gentle);
  }, [ratio, reduce, w]);
  const style = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1, w.value)) * 100}%` }));
  return (
    <View style={[styles.bar, { backgroundColor: c.surfaceMuted }]}>
      <Animated.View style={[styles.barFill, { backgroundColor: color }, style]} />
    </View>
  );
}

function QuantityBody({ m, h, accent }: { m: TaskCardModel; h: TaskCardHandlers; accent: string }) {
  const { c } = useTheme();
  const { task, progress: p } = m;
  const cumulative = task.inputMode === "cumulative";
  const shown = cumulative ? m.cumulative : p.value;
  return (
    <View style={styles.timeRow}>
      <PressableScale
        haptic="select"
        disabled={m.readOnly}
        onPress={() => h.number(task, cumulative ? "cumulative" : "amount", m.cumulative)}
        scaleTo={0.97}
        style={{ flex: 1 }}
        accessibilityLabel={`${cumulative ? "做到第" : "今天"} ${shown} ${task.unit}，點一下輸入數字`}
      >
        <Text variant="micro" color="textMuted">
          {cumulative ? "做到第" : "今天"}
        </Text>
        <Text tabular style={{ fontSize: 34, lineHeight: 40, fontWeight: "800", color: c.text }}>
          {formatNumber(shown)}
          <Text variant="callout" color="textMuted">{` ${task.unit}`}</Text>
        </Text>
        {!cumulative && p.target > 0 && (
          <>
            <Text variant="caption" color="textMuted">
              目標 {formatAmount(p.target, task.unit)}
            </Text>
            <Bar ratio={p.target ? p.value / p.target : 0} color={p.done ? palette.leaf500 : accent} />
          </>
        )}
        {!m.readOnly && (
          <Text variant="caption" style={{ color: accent, fontWeight: "700", marginTop: 6 }}>
            點數字直接輸入
          </Text>
        )}
      </PressableScale>
      {!m.readOnly && (
        <RoundButton onPress={() => h.plusOne(task)} color={accent} label={`加 1 ${task.unit}`}>
          <Text variant="headline" style={{ color: "#fff" }}>
            ＋1
          </Text>
        </RoundButton>
      )}
    </View>
  );
}

function CheckBody({ m, h }: { m: TaskCardModel; h: TaskCardHandlers }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const done = m.progress.done;
  const s = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  const press = () => {
    if (!reduce) s.value = withSequence(withSpring(0.85, spring.press), withSpring(1, spring.bouncy));
    h.check(m.task);
  };
  return (
    <View style={styles.checkRow}>
      <Text variant="callout" color="textMuted" style={{ flex: 1 }}>
        {done ? "做到了，真棒！" : m.future ? "到那天再打勾" : "做了就打勾"}
      </Text>
      <PressableScale onPress={press} disabled={m.readOnly} haptic={false} scaleTo={1} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={m.task.title}>
        <Animated.View style={[styles.bigCheck, { backgroundColor: done ? palette.leaf500 : c.surfaceMuted, borderColor: done ? palette.leaf500 : c.line }, style]}>
          <Check size={34} color={done ? "#fff" : c.textFaint} strokeWidth={3} />
        </Animated.View>
      </PressableScale>
    </View>
  );
}

function ChecklistBody({ m, h, accent, itemDone }: { m: TaskCardModel; h: TaskCardHandlers; accent: string; itemDone: (item: ChecklistItem) => boolean }) {
  const { c } = useTheme();
  const items = m.progress.checklist?.items ?? [];
  const locked = m.readOnly || (m.daily && m.future);
  const canAdd = !m.readOnly && (m.task.ownerId === null ? true : m.task.ownerId === m.me);
  return (
    <View style={{ marginTop: 10 }}>
      {m.progress.checklist && m.progress.checklist.total > 0 && (
        <Text variant="caption" color="textMuted" style={{ marginBottom: 6 }}>
          {m.progress.checklist.completed} / {m.progress.checklist.total} 項
        </Text>
      )}
      {items.length === 0 && (
        <Text variant="callout" color="textMuted" style={{ paddingVertical: 6 }}>
          {m.plan ? "這天沒有排項目" : "還沒有項目"}
        </Text>
      )}
      {items.map((item) => {
        const done = itemDone(item);
        return (
          <Animated.View key={item.id} layout={LinearTransition.duration(dur.base)} style={styles.itemRow}>
            <PressableScale
              onPress={() => h.toggleItem(m.task, item, m.daily)}
              disabled={locked}
              haptic={false}
              scaleTo={0.9}
              hitSlop={8}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: done }}
              accessibilityLabel={item.title}
              style={[styles.circle, { borderColor: done ? palette.leaf500 : c.textFaint, backgroundColor: done ? palette.leaf500 : "transparent" }]}
            >
              {done && <Check size={16} color="#fff" strokeWidth={3} />}
            </PressableScale>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant="body" numberOfLines={2} style={done ? { color: c.textMuted, textDecorationLine: "line-through" } : undefined}>
                {item.title}
              </Text>
              {(item.planDate || item.userId === null) && (
                <Text variant="micro" color="textFaint">
                  {[item.planDate ? `📅 ${shortDate(item.planDate)}` : null, item.userId === null && m.task.ownerId === null ? "大家的" : null].filter(Boolean).join(" · ")}
                </Text>
              )}
            </View>
            {m.canEditItem(item) && (
              <PressableScale haptic="select" hitSlop={10} onPress={() => h.itemMenu(item)} accessibilityLabel={`${item.title} 更多`}>
                <Ellipsis size={18} color={c.textFaint} />
              </PressableScale>
            )}
          </Animated.View>
        );
      })}
      {canAdd && (
        <PressableScale haptic="light" onPress={() => h.addItem(m.task, m.daily)} style={styles.addItem} accessibilityLabel="新增項目">
          <Plus size={18} color={accent} />
          <Text variant="callout" style={{ color: accent, fontWeight: "700" }}>
            新增項目
          </Text>
        </PressableScale>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radii.card, padding: 16, borderWidth: 0 },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  more: { width: 36, height: 36, alignItems: "center", justifyContent: "center", marginTop: -6, marginRight: -8 },
  timeRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 12 },
  smallRound: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  bar: { height: 8, borderRadius: 4, overflow: "hidden", marginTop: 8 },
  barFill: { height: "100%", borderRadius: 4 },
  checkRow: { flexDirection: "row", alignItems: "center", marginTop: 10 },
  bigCheck: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", borderWidth: 2 },
  itemRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
  circle: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  addItem: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, alignSelf: "flex-start" },
  freeBtn: { marginTop: 12, minHeight: 52, borderRadius: radii.lg, alignItems: "center", justifyContent: "center" },
  records: { marginTop: 12, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, gap: 2 },
  recordRow: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 32 },
});

