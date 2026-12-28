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
import { useT } from "@/i18n";

export const TasksTab = memo(function TasksTab({ room, accent }: { room: Room; accent: string }) {
  const { tr } = useT();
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
  /** 抵達面板打開時幫忙暫停的 → 沒抵達就關掉要恢復 */
  const pausedForFinish = useRef(false);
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
    latest.current.toast(r.error ?? tr("roomTasks.thatDidntWorkTryAgain"));
    return true;
  };

  const handlers = useMemo<TaskCardHandlers>(
    () => ({
      start: (task) => {
        const L = latest.current;
        if (L.session) {
          haptics.warning();
          L.toast(tr("roomTasks.youCanSwitchTasksOnce"));
          return;
        }
        if (!L.isToday) {
          L.toast(tr("roomTasks.youCanOnlySetOff"));
          return;
        }
        if (fail(L.actions.startTimer(L.roomId, task.id))) return;
        haptics.medium();
        setTimeout(haptics.light, 200);
        L.toast(tr("roomTasks.youreOffPaipaisTimingYou"));
      },
      pause: () => {
        if (!fail(latest.current.actions.pauseTimer())) haptics.light();
      },
      resume: () => {
        if (!fail(latest.current.actions.resumeTimer())) haptics.light();
      },
      // 按「抵達」：時間先停在這一刻（不然填備註、拍照的時候還在跑）；取消的話再接著跑
      finish: () => {
        const L = latest.current;
        const running = L.state.sessions.find((x) => x.userId === L.state.currentUserId && x.status === "running");
        pausedForFinish.current = !!running;
        if (running) L.actions.pauseTimer();
        setFinishOpen(true);
      },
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
          L.toast(tr("roomTasks.todaysIsDone", { title: task.title }));
        } else haptics.light();
      },
      number: (task, mode, current) => setNum({ task, mode, date: latest.current.date, current }),
      check: (task) => {
        const L = latest.current;
        const was = taskDayProgress(L.state, task, L.state.currentUserId, L.date).done;
        if (fail(L.actions.toggleSimpleCheck(task.id, L.date))) return;
        if (!was) {
          haptics.success();
          L.toast(tr("roomTasks.checkedIn"));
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
          L.toast(tr("roomTasks.checkedOffAllDone", { title: item.title }));
        } else {
          haptics.light();
          L.toast(tr("roomTasks.checkedOff", { title: item.title }));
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
        scheduleDelete({ id: record.id, label: tr("roomTasks.deletedARecord"), commit: () => L.actions.deleteRecord(record.id), onError: (e) => L.toast(e) });
      },
    }),
    [canEdit, tr], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const itemDone = useMemo(() => ({ itemDone: (item: ChecklistItem) => itemDoneOn(state, item, me, date) }), [state, me, date]);

  const model = (task: Task): TaskCardModel => {
    const daily = isDailyChecklist(state, task);
    return {
      task,
      progress: taskDayProgress(state, task, me, task.trackingType === "checklist" && !daily ? today : date),
      session: session && session.taskId === task.id ? session : null,
      busyElsewhere: !!session && session.taskId !== task.id,
      cover: room.cover,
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
  const listTitle = isToday ? tr("roomTasks.toDoToday") : future ? tr("roomTasks.toDo", { dayWord: dayWord(date) }) : tr("roomTasks.done", { dayWord: dayWord(date) });

  return (
    <View>
      <DayStrip state={state} room={room} today={today} value={date} onChange={(d) => setPicked(d === today ? null : d)} accent={accent} />

      <View style={styles.pad}>
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text variant="headline">{listTitle}</Text>
            {status.total > 0 && (
              <Text variant="caption" color="textMuted">
                {status.allDone ? tr("roomTasks.allDone2") : tr("roomTasks.done2", { doneCount: status.doneCount, total: status.total })}
              </Text>
            )}
          </View>
          {!isToday && days.includes(today) && (
            <PressableScale haptic="select" onPress={() => setPicked(null)} style={[styles.todayPill, { backgroundColor: accent }]} accessibilityLabel={tr("roomTasks.backToToday")}>
              <Text variant="caption" style={{ color: "#fff", fontWeight: "800" }}>
                {tr("roomTasks.backToToday")}
              </Text>
            </PressableScale>
          )}
        </View>

        {shared.length > 0 && (
          <Text variant="caption" color="textMuted" style={styles.group}>
            {tr("roomTasks.everyones2")}
          </Text>
        )}
        <View style={styles.list}>
          {shared.map((t) => (
            <TaskCard key={t.id} m={model(t)} h={handlers} accent={accent} offsetMs={offsetMs} stateRef={itemDone} />
          ))}
        </View>

        <Text variant="caption" color="textMuted" style={styles.group}>
          {tr("roomTasks.mine")}
        </Text>
        <View style={styles.list}>
          {mine.map((t) => (
            <TaskCard key={t.id} m={model(t)} h={handlers} accent={accent} offsetMs={offsetMs} stateRef={itemDone} />
          ))}
          {!readOnly && (
            <PressableScale haptic="light" scaleTo={0.98} onPress={() => setForm({ task: null })} style={[styles.add, { borderColor: accent }]} accessibilityLabel={tr("roomTasks.addTask")} testID="tasks-add">
              <Plus size={20} color={accent} strokeWidth={2.6} />
              <Text variant="bodyStrong" style={{ color: accent }}>
                {tr("roomTasks.addTask")}
              </Text>
            </PressableScale>
          )}
        </View>

        {shared.length === 0 && mine.length === 0 && (
          <Animated.View entering={FadeIn} style={styles.empty}>
            <Text variant="callout" color="textMuted" align="center">
              {future ? tr("roomTasks.nothingScheduledThisDayYet") : tr("roomTasks.nothingScheduledThisDayA")}
            </Text>
          </Animated.View>
        )}

        {off.length > 0 && (
          <>
            <PressableScale haptic="select" onPress={() => setOffOpen((v) => !v)} style={[styles.offRow, { backgroundColor: c.surface }]} accessibilityLabel={tr("roomTasks.otherTasks", { count: off.length })}>
              <Text variant="callout" color="textMuted">
                {tr("roomTasks.otherTasks2", { count: off.length })}</Text>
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
              toast(resting ? tr("roomTasks.okayLetsKeepGoingTogether") : tr("roomTasks.restingTodayYourStreakIs"));
            }}
            accessibilityRole="switch"
            accessibilityState={{ checked: resting }}
            style={[styles.rest, { backgroundColor: resting ? c.primarySoft : c.surface }]}
          >
            <Text style={{ fontSize: 20 }}>🌙</Text>
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">{resting ? tr("roomTasks.restingToday") : tr("roomTasks.takeARestToday")}</Text>
              <Text variant="caption" color="textMuted">
                {tr("roomTasks.restDaysWontBreakYour")}
              </Text>
            </View>
            <View style={[styles.switch, { backgroundColor: resting ? accent : c.line }]}>
              <View style={[styles.knob, resting && { alignSelf: "flex-end" }]} />
            </View>
          </PressableScale>
        )}
      </View>

      <TaskFormSheet open={!!form} onClose={() => setForm(null)} room={room} task={form?.task ?? null} presetDate={date} accent={accent} />
      <FinishSheet
        open={finishOpen}
        onClose={() => {
          setFinishOpen(false);
          // 還有計時（沒有真的抵達）而且是我們剛剛暫停的 → 接著跑
          const L = latest.current;
          const still = L.state.sessions.find((x) => x.userId === L.state.currentUserId && x.status === "paused");
          if (pausedForFinish.current && still) L.actions.resumeTimer();
          pausedForFinish.current = false;
        }}
        session={session} task={sessionTask} accent={accent} />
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
          toast(tr("roomTasks.isNowOnlyOn", { title: task.title, dayWord: dayWord(d) }));
        }}
        onCopy={setCopy}
        onDelete={setDel}
      />
      <CopyDaySheet task={copy} onClose={() => setCopy(null)} room={room} accent={accent} />
      <ItemMenuSheet item={itemMenu} onClose={() => setItemMenu(null)} room={room} accent={accent} />
      <ConfirmSheet
        open={!!del}
        title={tr("roomTasks.delete", { v: del?.title ?? "" })}
        body={del?.ownerId === null ? tr("roomTasks.thisIsASharedTask") : tr("roomTasks.thisTaskAndItsRecords")}
        confirm={tr("roomTasks.deleteTask")}
        danger
        onClose={() => setDel(null)}
        onConfirm={() => {
          const t = del;
          setDel(null);
          if (!t) return;
          if (fail(actions.deleteTask(t.id))) return;
          haptics.light();
          toast(tr("common.deleted"));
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
