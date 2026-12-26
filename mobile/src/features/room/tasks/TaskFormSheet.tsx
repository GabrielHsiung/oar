/**
 * 加任務／編輯任務（RN-UX §6.3；網頁 TaskFormSheet 的原生版）。
 * - 誰的：公開（我的，房間看得到）／私人（只有我）／給大家（共同任務，房主才有）
 * - 類型：打勾／時間／數量／清單／自由（編輯時不能改類型）
 * - 什麼時候：這天就好（預設，排在正在看的那天）／每天／平日／指定星期／一週 N 天
 * - 清單：一般（里程碑）／每日清單／每日計畫（項目各自有日期）
 * 送出是樂觀的：Sheet 立刻關、卡片立刻出現。
 */
import { memo, useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn, LinearTransition } from "react-native-reanimated";
import { X } from "lucide-react-native";
import { todayKey } from "@paipai/core/dates";
import { formatAmount, formatMinutes } from "@paipai/core/format";
import { checklistFor, isAdmin, isDailyChecklist, isPlanTask } from "@paipai/core/selectors";
import { LIMITS, type NewTaskInput } from "@paipai/core/store/actions";
import type { DateKey, InputMode, Room, Task, TrackingType } from "@paipai/core/types";
import { selectState, useActions, useData } from "@/data/store";
import { haptics } from "@/lib/haptics";
import { radii, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { Button } from "@/ui/Button";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { Chip, Field, OptionCard, SectionLabel } from "../form";
import { ScrollSheet } from "../ScrollSheet";
import { SegmentedTabs } from "../SegmentedTabs";
import { SchedulePicker } from "./SchedulePicker";
import { DEFAULT_SCHEDULE, scheduleFromTask, scheduleToInput, scheduleValid, scheduleWords, shortDate, type ScheduleValue } from "./schedule";
import { localized, tr, useT } from "@/i18n";
import { usePlan } from "@/features/settings/hooks";
import { PlusLockedSheet } from "../PlusSheets";

type FormKind = TrackingType | "check";
const KINDS: { kind: FormKind; label: string; hint: string; emoji: string }[] = localized(() => [
  { kind: "check", label: tr("roomTasks.checkOff"), hint: tr("common.checkItOffWhenDone"), emoji: "✅" },
  { kind: "time", label: tr("roomTasks.time"), hint: tr("roomTasks.timeItOrLogMinutes"), emoji: "⏱️" },
  { kind: "quantity", label: tr("common.amount"), hint: tr("roomTasks.pagesQuestionsKm"), emoji: "🔢" },
  { kind: "checklist", label: tr("roomTasks.checklist"), hint: tr("roomTasks.aFewSmallItems"), emoji: "📋" },
  { kind: "free", label: tr("roomTasks.freeForm"), hint: tr("roomTasks.writeWhatYouDid2"), emoji: "✍️" },
]);

type ListMode = "list" | "daily" | "plan";
const LIST_MODES: { value: ListMode; label: string; hint: string; emoji: string }[] = localized(() => [
  { value: "list", label: tr("roomTasks.simpleChecklist"), hint: tr("roomTasks.finishItemsOneByOne"), emoji: "📋" },
  { value: "daily", label: tr("roomTasks.dailyChecklist"), hint: tr("roomTasks.sameItemsEveryDayChecked"), emoji: "🔁" },
  { value: "plan", label: tr("roomTasks.dailyPlan"), hint: tr("roomTasks.differentItemsEachDayLike"), emoji: "🗓️" },
]);

type Audience = "public" | "private" | "room";

function canCount(room: Room, kind: FormKind, daily: boolean): boolean {
  if (room.goalMode === "none") return false;
  if (room.goalType === "checklist") return kind === "checklist" && !daily;
  if (room.goalType === "time") return kind === "time";
  if (kind === "check") return room.goalUnit === "次"; // i18n-exempt: stored unit
  return kind === "quantity";
}

export const TaskFormSheet = memo(function TaskFormSheet({
  open,
  onClose,
  room,
  task,
  presetDate,
  accent,
}: {
  open: boolean;
  onClose: () => void;
  room: Room;
  task?: Task | null;
  presetDate?: DateKey;
  accent?: string;
}) {
  const { tr } = useT();
  const state = useData(selectState)!;
  const actions = useActions();
  const toast = useToast();
  const { c } = useTheme();
  const editing = !!task;
  const admin = isAdmin(state, room.id);
  const me = state.currentUserId;

  const onceAt = (d?: DateKey): ScheduleValue => ({ ...DEFAULT_SCHEDULE, kind: "once", date: d ?? todayKey() });
  const initial = () => ({
    audience: (task ? (task.ownerId === null ? "room" : task.isPrivate ? "private" : "public") : "public") as Audience,
    kind: (task ? (task.simpleCheck && task.trackingType === "quantity" ? "check" : task.trackingType) : "check") as FormKind,
    title: task?.title ?? "",
    description: task?.description ?? "",
    target: task && task.targetValue > 0 ? String(task.targetValue) : "",
    unit: task?.trackingType === "quantity" && !task.simpleCheck ? task.unit : "",
    counts: task?.countsTowardRoom ?? false,
    inputMode: (task?.inputMode ?? "amount") as InputMode,
    schedule: task ? scheduleFromTask(task) : onceAt(presetDate),
    listMode: (task ? (isPlanTask(state, task) ? "plan" : isDailyChecklist(state, task) ? "daily" : "list") : "daily") as ListMode,
  });
  const [f, setF] = useState(initial);
  const [items, setItems] = useState<string[]>([]);
  const [itemDraft, setItemDraft] = useState("");
  const [touched, setTouched] = useState(false);
  const { isPlus } = usePlan();
  const [plusLock, setPlusLock] = useState(false);

  // 每次打開都從頭（編輯：帶入那個任務）
  useEffect(() => {
    if (!open) return;
    setF(initial());
    setItems([]);
    setItemDraft("");
    setTouched(false);
  }, [open, task?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch: Partial<ReturnType<typeof initial>>) => setF((x) => ({ ...x, ...patch }));
  const setAudience = (a: Audience) => {
    // 小任務預設「這天就好」，共同任務預設「每天」
    set(!editing && !touched ? { audience: a, schedule: a === "room" ? { ...DEFAULT_SCHEDULE } : onceAt(presetDate) } : { audience: a });
  };

  const personal = f.audience !== "room";
  const type: TrackingType = f.kind === "check" ? "quantity" : f.kind;
  const simple = f.kind === "check";
  const hasTarget = (type === "time" || type === "quantity") && !simple;
  const isDaily = type === "checklist" && f.listMode !== "list";
  const isPlanMode = type === "checklist" && f.listMode === "plan";
  const once = f.schedule.kind === "once";
  const showSchedule = type !== "checklist" || (isDaily && !isPlanMode) || (once && !isPlanMode);
  const countable = !personal && canCount(room, f.kind, isDaily);
  const countsOn = countable && f.counts;
  const lockedUnit = countsOn && type === "quantity" && !simple ? room.goalUnit : null;
  const finalUnit = simple ? "次" /* i18n-exempt: stored value */ : type === "time" ? "分鐘" : type === "checklist" ? "項" /* i18n-exempt: stored value */ : type === "free" ? "" : (lockedUnit ?? f.unit.trim());
  const targetNum = simple ? 1 : f.target.trim() === "" ? 0 : Number(f.target);
  const targetOk = !hasTarget || (Number.isFinite(targetNum) && targetNum >= 0);
  const unitOk = type !== "quantity" || finalUnit !== "";
  const itemsOk = editing || !isDaily || isPlanMode || items.length > 0 || itemDraft.trim() !== "";
  const valid = f.title.trim() !== "" && targetOk && unitOk && itemsOk && (!showSchedule || scheduleValid(f.schedule));
  const sched = showSchedule ? scheduleToInput(f.schedule) : { scheduleDays: [], timesPerWeek: null, onlyDate: null };

  const how = simple
    ? tr("common.checkItOffWhenDone")
    : isPlanMode
      ? tr("roomTasks.differentItemsEachDayCheck")
      : isDaily
        ? tr("roomTasks.checkOffAllItemsTo")
        : type === "checklist"
          ? tr("roomTasks.finishItemsOneByOne2")
          : type === "free"
            ? tr("roomTasks.writeWhatYouDid2")
            : targetNum > 0
              ? tr("roomTasks.eachTime", { v: type === "time" ? formatMinutes(targetNum) : formatAmount(targetNum, finalUnit || "") })
              : tr("roomTasks.logHowMuchYouDid");
  const summary = showSchedule ? tr("roomTasks.scheduleHow", { scheduleWords: scheduleWords(f.schedule), how }) : how;

  const audiences = useMemo(() => {
    const all: { key: Audience; label: string }[] = [
      { key: "public", label: tr("roomTasks.public") },
      { key: "private", label: tr("roomTasks.private") },
      { key: "room", label: tr("roomTasks.forEveryone") },
    ];
    if (editing) return task?.ownerId === null ? [] : all.slice(0, 2);
    return admin ? all : all.slice(0, 2);
  }, [editing, admin, task?.ownerId, tr]);

  const addItem = () => {
    const t = itemDraft.trim().slice(0, LIMITS.itemTitle);
    if (!t) return;
    haptics.light();
    setItems((xs) => [...xs, t]);
    setItemDraft("");
  };

  const submit = () => {
    if (!valid) {
      haptics.warning();
      return;
    }
    const title = f.title.trim().slice(0, LIMITS.taskTitle);
    if (task) {
      const r = actions.updateTask(task.id, {
        title,
        description: f.description.trim(),
        ...(hasTarget || simple ? { targetValue: targetNum } : {}),
        ...(type === "quantity" ? { unit: finalUnit, inputMode: simple ? "amount" : f.inputMode, simpleCheck: simple } : {}),
        ...(countable || task.countsTowardRoom ? { countsTowardRoom: countsOn } : {}),
        ...(task.ownerId !== null ? { isPrivate: f.audience === "private" } : {}),
        ...sched,
      });
      if (!r.ok) {
        haptics.warning();
        toast(r.error);
        return;
      }
      // 每日清單切換：把我看得到的項目重建成新模式（每日計畫不切換）
      const wasDaily = isDailyChecklist(state, task);
      if (type === "checklist" && !isPlanTask(state, task) && isDaily !== wasDaily) {
        for (const it of checklistFor(state, task, me)) {
          actions.deleteChecklistItem(it.id);
          actions.addChecklistItem(task.id, it.title, it.userId === null, isDaily);
        }
      }
      haptics.success();
      toast(tr("roomTasks.updated"));
      onClose();
      return;
    }
    const pending = itemDraft.trim();
    const input: NewTaskInput = {
      title,
      description: f.description.trim(),
      trackingType: type,
      targetValue: hasTarget || simple ? targetNum : 0,
      targetPeriod: "daily",
      unit: finalUnit,
      countsTowardRoom: countsOn,
      inputMode: type === "quantity" && !simple ? f.inputMode : "amount",
      checklist: type === "checklist" && !isPlanMode ? (pending ? [...items, pending] : items) : undefined,
      simpleCheck: simple,
      checklistDaily: isDaily && !isPlanMode,
      isPrivate: personal && f.audience === "private",
      ...sched,
    };
    const r = actions.addTask(room.id, input, personal);
    if (!r.ok) {
      haptics.warning();
      toast(r.error);
      return;
    }
    haptics.success();
    const where = sched.onlyDate ? (sched.onlyDate === todayKey() ? tr("common.today") : shortDate(sched.onlyDate)) : null;
    toast(
      !personal
        ? tr("roomTasks.addedEveryoneCanSeeIt", { title })
        : tr(f.audience === "private" ? (where ? "roomTasks.addedOnPrivate" : "roomTasks.addedTitlePrivate") : where ? "roomTasks.addedOn" : "roomTasks.addedTitle", { where, title }),
    );
    onClose();
  };

  const footer = <Button title={editing ? tr("common.save") : tr("roomTasks.addIt")} onPress={submit} disabled={!valid} />;

  return (
    <ScrollSheet open={open} onClose={onClose} title={editing ? tr("roomTasks.editTask") : tr("roomTasks.addTask")} footer={footer}>
      <Animated.View layout={LinearTransition.duration(dur.base)}>
        {audiences.length > 0 && (
          <>
            <SegmentedTabs tabs={audiences} value={f.audience} onChange={setAudience} accent={accent} style={{ marginTop: 10 }} />
            <Text variant="caption" color="textMuted" style={{ marginTop: 6 }}>
              {f.audience === "public"
                ? tr("roomTasks.buddiesInTheRoomCan")
                : f.audience === "private"
                  ? tr("roomTasks.onlyYouCanSeeIt")
                  : tr("roomTasks.sharedTaskItShowsUp")}
            </Text>
          </>
        )}

        <SectionLabel>{tr("roomTasks.whatToDo")}</SectionLabel>
        <Field
          inSheet
          value={f.title}
          onChangeText={(title) => set({ title })}
          placeholder={simple ? tr("roomTasks.eGWorkoutSleepEarly") : type === "time" ? tr("roomTasks.eGStudyPracticePiano") : type === "quantity" ? tr("roomTasks.eGBibleChaptersRead") : tr("roomTasks.taskName")}
          maxLength={LIMITS.taskTitle}
          returnKeyType="done"
          accessibilityLabel={tr("roomTasks.taskName")}
        />

        {!editing && (
          <>
            <SectionLabel>{tr("roomTasks.howItsCounted")}</SectionLabel>
            <View style={styles.kinds}>
              {KINDS.map((k) => (
                <OptionCard
                  key={k.kind}
                  title={k.label}
                  hint={k.hint}
                  emoji={k.emoji}
                  on={f.kind === k.kind}
                  accent={accent}
                  onPress={() => set({ kind: k.kind })}
                  style={styles.kind}
                />
              ))}
            </View>
          </>
        )}

        {hasTarget && (
          <Animated.View entering={FadeIn.duration(dur.fast)}>
            <SectionLabel>{type === "time" ? tr("roomTasks.goalPerSessionMinutes") : tr("roomTasks.goalPerSession")}</SectionLabel>
            <View style={styles.row}>
              <View style={{ width: 110 }}>
                <Field
                  inSheet
                  value={f.target}
                  onChangeText={(t) => set({ target: t.replace(/[^0-9.]/g, "") })}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  style={{ textAlign: "center", fontWeight: "700", fontSize: 18 }}
                  accessibilityLabel={tr("roomTasks.goal2")}
                />
              </View>
              {type === "quantity" &&
                (lockedUnit ? (
                  <Text variant="bodyStrong" color="textMuted">
                    {tr("roomTasks.sameAsSharedProgress", { lockedUnit })}</Text>
                ) : (
                  <View style={{ flex: 1 }}>
                    <Field inSheet value={f.unit} onChangeText={(unit) => set({ unit })} placeholder={tr("roomTasks.unitPagesChaptersKm")} maxLength={10} accessibilityLabel={tr("roomTasks.unit")} />
                  </View>
                ))}
              {type === "time" && (
                <View style={styles.quick}>
                  {[15, 30, 60].map((m) => (
                    <Chip key={m} label={`${m}`} on={f.target === String(m)} accent={accent} onPress={() => set({ target: String(m) })} style={{ paddingHorizontal: 12 }} />
                  ))}
                </View>
              )}
            </View>
            {type === "quantity" && (
              <View style={[styles.quick, { marginTop: 10 }]}>
                <Chip label={tr("roomTasks.logHowMuchThisTime")} on={f.inputMode === "amount"} accent={accent} onPress={() => set({ inputMode: "amount" })} />
                <Chip label={tr("roomTasks.logHowFarYouveReached")} on={f.inputMode === "cumulative"} accent={accent} onPress={() => set({ inputMode: "cumulative" })} />
              </View>
            )}
          </Animated.View>
        )}

        {type === "checklist" && !editing && (
          <Animated.View entering={FadeIn.duration(dur.fast)}>
            <SectionLabel>{tr("roomTasks.checklistStyle")}</SectionLabel>
            <View style={{ gap: 8 }}>
              {LIST_MODES.map((m) => (
                <OptionCard key={m.value} title={m.label} hint={m.hint} emoji={m.emoji} on={f.listMode === m.value} accent={accent} onPress={() => set({ listMode: m.value })} />
              ))}
            </View>
            {!isPlanMode ? (
              <>
                <SectionLabel>{tr("roomTasks.items2")}</SectionLabel>
                {items.map((it, i) => (
                  <View key={`${i}-${it}`} style={[styles.item, { backgroundColor: c.surfaceMuted }]}>
                    <Text variant="body" style={{ flex: 1 }} numberOfLines={2}>
                      {it}
                    </Text>
                    <PressableScale haptic="select" onPress={() => setItems((xs) => xs.filter((_, j) => j !== i))} hitSlop={8} accessibilityLabel={tr("roomTasks.remove", { it })}>
                      <X size={18} color={c.textMuted} />
                    </PressableScale>
                  </View>
                ))}
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Field
                      inSheet
                      value={itemDraft}
                      onChangeText={setItemDraft}
                      placeholder={isDaily ? tr("roomTasks.eGDrinkWaterStretch") : tr("roomTasks.eGFinishTheDesign")}
                      maxLength={LIMITS.itemTitle}
                      onSubmitEditing={addItem}
                      submitBehavior="submit"
                      returnKeyType="next"
                      accessibilityLabel={tr("roomTasks.addAnItem")}
                    />
                  </View>
                  <Button title={tr("roomTasks.add")} size="md" variant="secondary" onPress={addItem} disabled={!itemDraft.trim()} />
                </View>
              </>
            ) : (
              <Text variant="caption" color="textMuted" style={{ marginTop: 8 }}>
                {tr("roomTasks.onceItsCreatedTapAdd")}
              </Text>
            )}
          </Animated.View>
        )}

        {showSchedule && (
          <>
            <SectionLabel>{tr("roomTasks.whenToDoIt")}</SectionLabel>
            <SchedulePicker
              value={f.schedule}
              onChange={(schedule) => {
                setTouched(true);
                set({ schedule });
              }}
              accent={accent}
              from={room.startDate}
              to={room.endDate ?? undefined}
              lockedKinds={isPlus ? [] : ["days", "perWeek"]}
              onLocked={() => setPlusLock(true)}
            />
            <PlusLockedSheet open={plusLock} onClose={() => setPlusLock(false)} title={tr("roomTasks.plusScheduleTitle")} line={tr("roomTasks.plusScheduleLine")} />
          </>
        )}

        {countable && (
          <PressableScale
            haptic="select"
            onPress={() => set({ counts: !f.counts })}
            accessibilityRole="switch"
            accessibilityState={{ checked: f.counts }}
            style={[styles.toggle, { backgroundColor: f.counts ? (accent ? `${accent}22` : c.primarySoft) : c.surfaceMuted }]}
          >
            <Text style={{ fontSize: 20 }}>{f.counts ? "🤝" : "➕"}</Text>
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">{tr("roomTasks.countsTowardSharedProgress")}</Text>
              <Text variant="caption" color="textMuted">
                {tr("roomTasks.everyonesWorkAddsToThe")}
              </Text>
            </View>
            <Text variant="bodyStrong" style={{ color: f.counts ? (accent ?? c.primary) : c.textFaint }}>
              {f.counts ? tr("roomTasks.on") : tr("roomTasks.off")}
            </Text>
          </PressableScale>
        )}

        <SectionLabel>{tr("roomTasks.descriptionOptional")}</SectionLabel>
        <Field inSheet value={f.description} onChangeText={(description) => set({ description })} placeholder={tr("roomTasks.aLittleReminderForYourself")} maxLength={200} multiline accessibilityLabel={tr("roomTasks.description")} />

        <View style={[styles.summary, { backgroundColor: c.surfaceMuted }]}>
          <Text variant="caption" color="textMuted">
            {summary}
          </Text>
        </View>
      </Animated.View>
    </ScrollSheet>
  );
});

const styles = StyleSheet.create({
  kinds: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  kind: { flexBasis: "48%", flexGrow: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8 },
  quick: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  item: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, minHeight: 44, borderRadius: radii.md, marginBottom: 6 },
  toggle: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: radii.lg, marginTop: 18 },
  summary: { marginTop: 18, padding: 12, borderRadius: radii.md },
});
