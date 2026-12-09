/**
 * 任務段（RN-UX §6.3）：日期條＋一張清單（大家的／我的）＋「＋ 加任務」＋「其他任務（3）›」＋「今天休息一下 🌙」。
 * 所有動作樂觀：按下立刻變、離線也先成功。刪紀錄＝立刻藏起來＋5 秒復原（UndoBar 在房間外框）。
 */
import { memo, useCallback, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { ChevronDown, Plus } from "lucide-react-native";
import { todayKey } from "@paipai/core/dates";
import {
  cumulativeUpTo,
  dayStatus,
  getMyTasks,
  isAdmin,
  isDailyChecklist,
  isPlanTask,
  isScheduledOn,
  itemDoneOn,
  mySession,
  taskDayProgress,
} from "@paipai/core/selectors";
import type { ChecklistItem, DateKey, Room, Task, TaskRecord } from "@paipai/core/types";
import { selectState, useActions, useData } from "@/data/store";
import { scheduleDelete, usePendingHidden } from "@/features/social/pendingDelete";
import { haptics } from "@/lib/haptics";
import { radii, useTheme } from "@/theme";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { ConfirmSheet } from "../ConfirmSheet";
import { DayStrip, defaultDay, journeyDays } from "./DayStrip";
import { dayWord } from "./schedule";
import { AddItemSheet, CopyDaySheet, FinishSheet, ItemMenuSheet, NoteSheet, NumberSheet, TaskMenuSheet, type AddItemTarget, type NumberTarget } from "./sheets";
import { TaskCard, type TaskCardHandlers, type TaskCardModel } from "./TaskCard";
import { TaskFormSheet } from "./TaskFormSheet";

export const TasksTab = memo(function TasksTab({ room, accent }: { room: Room; accent: string }) {
  const { c } = useTheme();
  const state = useData(selectState)!;
  const offsetMs = useData((s) => s.sync.clockOffsetMs);
  const actions = useActions();
  const toast = useToast();
  const hidden = usePendingHidden();
  const today = todayKey();
  const me = state.currentUserId;
  const roomId = room.id;
  const days = useMemo(() => journeyDays(room, today), [room, today]);
  const [picked, setPicked] = useState<DateKey | null>(null);
  const date = picked && days.includes(picked) ? picked : defaultDay(days, today);
  const isToday = date === today;
  const future = date > today;
  const readOnly = room.status !== "active";
  const admin = isAdmin(state, roomId);
  const session = mySession(state);
  const [offOpen, setOffOpen] = useState(false);

  const tasks = getMyTasks(state, roomId, me);
  const byDay = (a: Task, b: Task) => Number(Boolean(b.onlyDate)) - Number(Boolean(a.onlyDate));
  const scheduled = (t: Task) => isScheduledOn(t, date);
  const shared = tasks.filter((t) => t.ownerId === null && scheduled(t)).sort(byDay);
  const mine = tasks.filter((t) => t.ownerId === me && scheduled(t)).sort(byDay);
  const off = tasks.filter((t) => !t.onlyDate && !scheduled(t));
  const status = dayStatus(state, roomId, me, date);
  const resting = state.members.find((m) => m.roomId === roomId && m.userId === me)?.restDates.includes(today) ?? false;

  /* ───────── 面板 ───────── */
  const [form, setForm] = useState<{ task: Task | null } | null>(null);
  const [finishOpen, setFinishOpen] = useState(false);
  const [num, setNum] = useState<NumberTarget | null>(null);
  const [note, setNote] = useState<{ task: Task; date: DateKey } | null>(null);
  const [addItem, setAddItem] = useState<AddItemTarget | null>(null);
  const [menu, setMenu] = useState<{ task: Task; date: DateKey; canEdit: boolean } | null>(null);
  const [copy, setCopy] = useState<Task | null>(null);
  const [itemMenu, setItemMenu] = useState<ChecklistItem | null>(null);
  const [del, setDel] = useState<Task | null>(null);

  const canEdit = useCallback((t: Task) => !readOnly && (t.ownerId === null ? admin : t.ownerId === me), [readOnly, admin, me]);

  /* ───────── 卡片動作（穩定參考） ───────── */
  const latest = useRef({ state, actions, toast, date, roomId, session, isToday, readOnly, future, admin });
  latest.current = { state, actions, toast, date, roomId, session, isToday, readOnly, future, admin };
  const fail = (r: { ok: boolean; error?: string }) => {
    if (r.ok) return false;
    haptics.warning();
    latest.current.toast(r.error ?? "沒有成功，再試一次");
    return true;
  };

  const handlers = useMemo<TaskCardHandlers>(
    () => ({
      start: (task) => {
        const L = latest.current;
        if (L.session) {
          haptics.warning();
          L.toast("抵達之後就能換任務囉");
          return;
        }
        if (!L.isToday) {
          L.toast("只能從今天出發；過去的日子可以補登時間");
          return;
        }
        if (fail(L.actions.startTimer(L.roomId, task.id))) return;
        haptics.medium();
        setTimeout(haptics.light, 200);
        L.toast("出發！拍拍幫你計時 ⏱️");
      },
      pause: () => {
        if (!fail(latest.current.actions.pauseTimer())) haptics.light();
      },
      resume: () => {
        if (!fail(latest.current.actions.resumeTimer())) haptics.light();
      },
      finish: () => setFinishOpen(true),
      plusOne: (task) => {
        const L = latest.current;
        const r =
          task.inputMode === "cumulative"
            ? L.actions.addRecords({
                roomId: L.roomId,
                taskId: task.id,
                entries: [{ date: L.date, value: cumulativeUpTo(L.state, task.id, L.state.currentUserId, L.date) + 1 }],
                cumulative: true,
                source: L.isToday ? "input" : "manual",
              })
            : L.actions.addRecord({ roomId: L.roomId, taskId: task.id, value: 1, date: L.date, source: L.isToday ? "input" : "manual" });
        if (fail(r)) return;
        const before = taskDayProgress(L.state, task, L.state.currentUserId, L.date);
        if (!before.done && before.target > 0 && before.value + 1 >= before.target) {
          haptics.success();
          L.toast(`今天的「${task.title}」完成了 ✨`);
        } else haptics.light();
      },
      number: (task, mode, current) => setNum({ task, mode, date: latest.current.date, current }),
      check: (task) => {
        const L = latest.current;
        const was = taskDayProgress(L.state, task, L.state.currentUserId, L.date).done;
        if (fail(L.actions.toggleSimpleCheck(task.id, L.date))) return;
        if (!was) {
          haptics.success();
          L.toast("打卡完成！");
        } else haptics.light();
      },
      toggleItem: (task, item, daily) => {
        const L = latest.current;
        const was = itemDoneOn(L.state, item, L.state.currentUserId, L.date);
        if (fail(daily ? L.actions.toggleDailyCheck(item.id, L.date) : L.actions.toggleChecklistItem(item.id))) return;
        if (was) return haptics.light();
        const p = taskDayProgress(L.state, task, L.state.currentUserId, L.date).checklist;
        if (p && p.completed + 1 === p.total) {
          haptics.success();
          L.toast(`勾好了：${item.title} ✅ 全部完成！`);
        } else {
          haptics.light();
          L.toast(`勾好了：${item.title} ✅`);
        }
      },
      addItem: (task, daily) => {
        const L = latest.current;
        setAddItem({ task, date: L.date, daily, canShare: task.ownerId === null && L.admin, sharedDefault: task.ownerId === null ? task.countsTowardRoom || L.admin : false });
      },
      itemMenu: setItemMenu,
      note: (task) => setNote({ task, date: latest.current.date }),
      menu: (task) => setMenu({ task, date: latest.current.date, canEdit: canEdit(task) }),
      deleteRecord: (record: TaskRecord) => {
        const L = latest.current;
        haptics.light();
        scheduleDelete({ id: record.id, label: "刪掉了一筆紀錄", commit: () => L.actions.deleteRecord(record.id), onError: (e) => L.toast(e) });
      },
    }),
    [canEdit], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const itemDone = useMemo(() => ({ itemDone: (item: ChecklistItem) => itemDoneOn(state, item, me, date) }), [state, me, date]);

  const model = (task: Task): TaskCardModel => {
    const daily = isDailyChecklist(state, task);
    return {
      task,
      progress: taskDayProgress(state, task, me, task.trackingType === "checklist" && !daily ? today : date),
      session: session && session.taskId === task.id ? session : null,
      busyElsewhere: !!session && session.taskId !== task.id,
      daily,
      plan: isPlanTask(state, task),
      readOnly: readOnly || (future && task.trackingType !== "checklist"),
      future,
      canEdit: canEdit(task),
      canEditItem: (item) => !readOnly && (item.userId === null ? admin : item.userId === me),
      me,
      date,
      hiddenRecords: hidden,
      cumulative: task.inputMode === "cumulative" ? cumulativeUpTo(state, task.id, me, date) : 0,
    };
  };

  const sessionTask = session ? (state.tasks.find((t) => t.id === session.taskId) ?? null) : null;
  const listTitle = isToday ? "今天要做" : future ? `${dayWord(date)}要做` : `${dayWord(date)}做的事`;

  return (
    <View>
      <DayStrip state={state} room={room} today={today} value={date} onChange={(d) => setPicked(d === today ? null : d)} accent={accent} />

      <View style={styles.pad}>
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text variant="headline">{listTitle}</Text>
            {status.total > 0 && (
              <Text variant="caption" color="textMuted">
                {status.allDone ? "全部完成了 🎉" : `做到 ${status.doneCount} / ${status.total} 項`}
              </Text>
            )}
          </View>
          {!isToday && days.includes(today) && (
            <PressableScale haptic="select" onPress={() => setPicked(null)} style={[styles.todayPill, { backgroundColor: accent }]} accessibilityLabel="回到今天">
              <Text variant="caption" style={{ color: "#fff", fontWeight: "800" }}>
                回到今天
              </Text>
            </PressableScale>
          )}
        </View>

        {shared.length > 0 && (
          <Text variant="caption" color="textMuted" style={styles.group}>
            👥 大家的
          </Text>
        )}
        <View style={styles.list}>
          {shared.map((t) => (
            <TaskCard key={t.id} m={model(t)} h={handlers} accent={accent} offsetMs={offsetMs} stateRef={itemDone} />
          ))}
        </View>

        <Text variant="caption" color="textMuted" style={styles.group}>
          🙋 我的
        </Text>
        <View style={styles.list}>
          {mine.map((t) => (
            <TaskCard key={t.id} m={model(t)} h={handlers} accent={accent} offsetMs={offsetMs} stateRef={itemDone} />
          ))}
          {!readOnly && (
            <PressableScale haptic="light" scaleTo={0.98} onPress={() => setForm({ task: null })} style={[styles.add, { borderColor: accent }]} accessibilityLabel="加任務">
              <Plus size={20} color={accent} strokeWidth={2.6} />
              <Text variant="bodyStrong" style={{ color: accent }}>
                加任務
              </Text>
            </PressableScale>
          )}
        </View>

        {shared.length === 0 && mine.length === 0 && (
          <Animated.View entering={FadeIn} style={styles.empty}>
            <Text variant="callout" color="textMuted" align="center">
              {future ? "這天還沒有排任務，可以先加一個" : "這天沒有排任務，休息一下也很好"}
            </Text>
          </Animated.View>
        )}

        {off.length > 0 && (
          <>
            <PressableScale haptic="select" onPress={() => setOffOpen((v) => !v)} style={[styles.offRow, { backgroundColor: c.surface }]} accessibilityLabel={`其他任務 ${off.length} 個`}>
              <Text variant="callout" color="textMuted">
                其他任務（{off.length}）
              </Text>
              <ChevronDown size={18} color={c.textMuted} style={{ transform: [{ rotate: offOpen ? "180deg" : "0deg" }] }} />
            </PressableScale>
            {offOpen && (
              <Animated.View entering={FadeIn} style={styles.list}>
                {off.map((t) => (
                  <TaskCard key={t.id} m={model(t)} h={handlers} accent={accent} offsetMs={offsetMs} stateRef={itemDone} />
                ))}
              </Animated.View>
            )}
          </>
        )}

        {!readOnly && days.includes(today) && (
          <PressableScale
            haptic="select"
            onPress={() => {
              const r = actions.setRestToday(roomId, !resting);
              if (fail(r)) return;
              haptics.light();
              toast(resting ? "好，今天繼續一起前進 ✨" : "今天休息一下 🌙 火不會斷");
            }}
            accessibilityRole="switch"
            accessibilityState={{ checked: resting }}
            style={[styles.rest, { backgroundColor: resting ? c.primarySoft : c.surface }]}
          >
            <Text style={{ fontSize: 20 }}>🌙</Text>
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">{resting ? "今天在休息" : "今天休息一下"}</Text>
              <Text variant="caption" color="textMuted">
                休息日不會讓連續天數斷掉
              </Text>
            </View>
            <View style={[styles.switch, { backgroundColor: resting ? accent : c.line }]}>
              <View style={[styles.knob, resting && { alignSelf: "flex-end" }]} />
            </View>
          </PressableScale>
        )}
      </View>

      <TaskFormSheet open={!!form} onClose={() => setForm(null)} room={room} task={form?.task ?? null} presetDate={date} accent={accent} />
      <FinishSheet open={finishOpen} onClose={() => setFinishOpen(false)} session={session} task={sessionTask} accent={accent} />
      <NumberSheet target={num} onClose={() => setNum(null)} room={room} />
      <NoteSheet target={note} onClose={() => setNote(null)} room={room} />
      <AddItemSheet target={addItem} onClose={() => setAddItem(null)} room={room} accent={accent} />
      <TaskMenuSheet
        target={menu}
        onClose={() => setMenu(null)}
        onEdit={(task) => setForm({ task })}
        onOnlyDay={(task, d) => {
          if (fail(actions.updateTask(task.id, { onlyDate: d, scheduleDays: [], timesPerWeek: null }))) return;
          haptics.light();
          toast(`「${task.title}」改成只有${dayWord(d)}`);
        }}
        onCopy={setCopy}
        onDelete={setDel}
      />
      <CopyDaySheet task={copy} onClose={() => setCopy(null)} room={room} accent={accent} />
      <ItemMenuSheet item={itemMenu} onClose={() => setItemMenu(null)} room={room} accent={accent} />
      <ConfirmSheet
        open={!!del}
        title={`刪除「${del?.title ?? ""}」？`}
        body={del?.ownerId === null ? "這是大家的任務：每個人的這個任務和紀錄都會一起消失，沒辦法復原。" : "這個任務和它的紀錄都會一起消失，沒辦法復原。"}
        confirm="刪除任務"
        danger
        onClose={() => setDel(null)}
        onConfirm={() => {
          const t = del;
          setDel(null);
          if (!t) return;
          if (fail(actions.deleteTask(t.id))) return;
          haptics.light();
          toast("刪掉了");
        }}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 16 },
  titleRow: { flexDirection: "row", alignItems: "center", marginTop: 8 },
  todayPill: { height: 34, paddingHorizontal: 14, borderRadius: radii.pill, justifyContent: "center" },
  group: { fontWeight: "700", marginTop: 18, marginBottom: 8, marginLeft: 4 },
  list: { gap: 12 },
  add: { height: 56, borderRadius: radii.card, borderWidth: 1.5, borderStyle: "dashed", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  empty: { paddingVertical: 24 },
  offRow: { marginTop: 18, height: 48, borderRadius: radii.lg, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  rest: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: radii.lg, marginTop: 18 },
  switch: { width: 46, height: 28, borderRadius: 14, padding: 3, justifyContent: "center" },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: "#fff" },
});
