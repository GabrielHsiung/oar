/**
 * 任務段的面板（一個任務段只各放一個，TasksTab 管開關）：
 * - FinishSheet：抵達（備註公開 500／私人 1000 字、照片、算進今天）；不到 1 分鐘先問
 * - NumberSheet：數量直接輸入（這次多少／做到第幾）、時間補登分鐘
 * - NoteSheet：自由紀錄「寫下今天做了什麼」
 * - AddItemSheet：清單新增項目（每日清單可選「只有這天」或「每天都有」）
 * - TaskMenuSheet：「⋯」編輯／只有這天／複製到某天／刪除
 * - ItemMenuSheet：清單項目改名／改日期／刪除
 */
import { MINUTES_UNIT, unitLabel } from "@paipai/core/format";
import { memo, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { Camera, CalendarDays, Copy, Pencil, Pin, Trash2, X } from "lucide-react-native";
import { todayKey } from "@paipai/core/dates";
import { sessionElapsedSeconds } from "@paipai/core/selectors";
import { LIMITS } from "@paipai/core/store/actions";
import type { ChecklistItem, DateKey, Room, Task, TaskSession } from "@paipai/core/types";
import { useActions, useServerNow } from "@/data/store";
import { squareJpeg } from "@/features/camera/capture";
import { haptics } from "@/lib/haptics";
import { savePendingPhoto } from "@/lib/photos";
import { palette, radii, useTheme } from "@/theme";
import { Button } from "@/ui/Button";
import { PressableScale } from "@/ui/PressableScale";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { Chip, DatePickRow, Field, SectionLabel } from "../form";
import { dayWord, shortDate } from "./schedule";
import { useT } from "@/i18n";

/* ───────── 抵達 ───────── */

export const FinishSheet = memo(function FinishSheet({
  session,
  task,
  open,
  onClose,
  accent,
}: {
  session: TaskSession | null;
  task: Task | null;
  open: boolean;
  onClose: () => void;
  accent?: string;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const actions = useActions();
  const toast = useToast();
  const now = useServerNow();
  const [note, setNote] = useState("");
  const [priv, setPriv] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  useEffect(() => {
    if (open) {
      setNote("");
      setPriv(false);
      setPhoto(null);
    }
  }, [open]);
  const short = !!session && open && sessionElapsedSeconds(session, now()) < 60;
  const max = priv ? 1000 : LIMITS.recordNote;

  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.9 }).catch(() => null);
    const a = res && !res.canceled ? res.assets[0] : null;
    if (!a) return;
    const sq = await squareJpeg(a.uri, a.width, a.height).catch(() => null);
    if (sq) setPhoto(sq.uri);
  };

  const finish = async () => {
    if (!session) return onClose();
    const ref = photo ? await savePendingPhoto(photo, session.roomId).catch(() => null) : null;
    const r = actions.finishTimer({ note: note.trim().slice(0, max), photo: ref, privateNote: priv });
    if (!r.ok) {
      haptics.warning();
      toast(r.error);
      return;
    }
    haptics.success();
    toast(r.minutes ? tr("roomTasks.arrivedMinNiceWork", { minutes: r.minutes }) : tr("roomTasks.arrived"));
    onClose();
  };

  if (short)
    return (
      <Sheet open={open} onClose={onClose}>
        <Text variant="headline" style={{ marginBottom: 6 }}>
          {tr("roomTasks.lessThanAMinuteSince")}
        </Text>
        <Text variant="callout" color="textMuted" style={{ marginBottom: 18 }}>
          {tr("roomTasks.timersUnderAMinuteArent")}
        </Text>
        <View style={{ gap: 10 }}>
          <Button title={tr("common.keepTiming")} onPress={onClose} />
          <Button
            title={tr("roomTasks.cancelThisTrip")}
            variant="secondary"
            onPress={() => {
              actions.cancelTimer();
              haptics.light();
              onClose();
            }}
          />
        </View>
      </Sheet>
    );

  return (
    <Sheet open={open} onClose={onClose}>
      <Text variant="headline">{tr("roomTasks.arrivedAt", { v: task?.title ?? tr("common.tasks") })}</Text>
      <Text variant="caption" color="textMuted" style={{ marginTop: 2 }}>
        {tr("roomTasks.countsTowardToday")}
      </Text>
      <View style={[styles.row, { marginTop: 14 }]}>
        <Chip label={tr("roomTasks.shareWithEveryone")} on={!priv} accent={accent} onPress={() => setPriv(false)} />
        <Chip label={tr("roomTasks.onlyICanSeeIt")} on={priv} accent={accent} onPress={() => setPriv(true)} />
      </View>
      <View style={{ marginTop: 12 }}>
        <Field
          inSheet
          value={note}
          onChangeText={setNote}
          placeholder={priv ? tr("roomTasks.aNoteToYourself") : tr("roomTasks.youMadeItSaySomething")}
          maxLength={max}
          counter={note.length}
          multiline
          accessibilityLabel={tr("roomTasks.note")}
        />
      </View>
      <View style={[styles.row, { marginTop: 22 }]}>
        {photo ? (
          <View>
            <Image source={{ uri: photo }} style={styles.thumb} contentFit="cover" />
            <PressableScale onPress={() => setPhoto(null)} haptic="select" style={[styles.thumbX, { backgroundColor: palette.ink900 }]} accessibilityLabel={tr("roomTasks.removePhoto")}>
              <X size={14} color="#fff" />
            </PressableScale>
          </View>
        ) : (
          <PressableScale onPress={pick} haptic="light" style={[styles.addPhoto, { backgroundColor: c.surfaceMuted }]} accessibilityLabel={tr("roomTasks.addAPhoto")}>
            <Camera size={20} color={c.textMuted} />
            <Text variant="caption" color="textMuted">
              {tr("roomTasks.addPhoto")}
            </Text>
          </PressableScale>
        )}
        <View style={{ flex: 1 }}>
          <Button title={tr("roomTasks.arrive")} variant="primary" onPress={finish} />
        </View>
      </View>
    </Sheet>
  );
});

/* ───────── 數字輸入 ───────── */

export interface NumberTarget {
  task: Task;
  /** amount：這次多少；cumulative：做到第幾；minutes：補登分鐘 */
  mode: "amount" | "cumulative" | "minutes";
  date: DateKey;
  /** 做到第幾的目前值 */
  current?: number;
}

export const NumberSheet = memo(function NumberSheet({ target, onClose, room }: { target: NumberTarget | null; onClose: () => void; room: Room }) {
  const { tr } = useT();
  const actions = useActions();
  const toast = useToast();
  const [v, setV] = useState("");
  const [note, setNote] = useState("");
  const [last, setLast] = useState(target);
  if (target && target !== last) setLast(target);
  const t = target ?? last;
  useEffect(() => {
    if (target) {
      setV(target.mode === "cumulative" && target.current ? String(target.current + 1) : "");
      setNote("");
    }
  }, [target]);
  if (!t) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;
  const unit = unitLabel(t.mode === "minutes" ? MINUTES_UNIT : t.task.unit);
  const n = Number(v);
  const ok = v.trim() !== "" && Number.isFinite(n) && n > 0 && n <= LIMITS.recordValue;

  const save = () => {
    if (!ok) {
      haptics.warning();
      return;
    }
    const isToday = t.date === todayKey();
    const r =
      t.mode === "cumulative"
        ? actions.addRecords({ roomId: room.id, taskId: t.task.id, entries: [{ date: t.date, value: n, note: note.trim() }], cumulative: true, source: isToday ? "input" : "manual" })
        : actions.addRecord({ roomId: room.id, taskId: t.task.id, value: n, date: t.date, note: note.trim(), source: t.mode === "minutes" || !isToday ? "manual" : "input" });
    if (!r.ok) {
      haptics.warning();
      toast(r.error);
      return;
    }
    const skipped = (r as { skipped?: string[] }).skipped;
    if (skipped && skipped.length) {
      haptics.warning();
      toast(tr("roomTasks.itNeedsToBeMore", { v: t.current ?? 0 }));
      return;
    }
    haptics.success();
    toast(t.mode === "cumulative" ? tr("roomTasks.loggedReached", { n, unit }) : tr("roomTasks.logged", { n, unit }));
    onClose();
  };

  return (
    <Sheet open={!!target} onClose={onClose}>
      <Text variant="headline">
        {t.mode === "cumulative" ? tr("roomTasks.howFarDidYouGet", { unit }) : t.mode === "minutes" ? tr("roomTasks.logPastTime") : tr("roomTasks.howMuchThisTime", { title: t.task.title })}
      </Text>
      <Text variant="caption" color="textMuted" style={{ marginTop: 2 }}>
        {dayWord(t.date)}
        {t.mode === "cumulative" && t.current ? tr("roomTasks.lastTimeYouReached", { current: t.current, unit }) : ""}
      </Text>
      <View style={[styles.row, { marginTop: 16 }]}>
        <View style={{ flex: 1 }}>
          <Field
            inSheet
            big
            value={v}
            onChangeText={(x) => setV(x.replace(/[^0-9.]/g, ""))}
            keyboardType="decimal-pad"
            autoFocus
            placeholder="0"
            style={{ textAlign: "center", fontSize: 28 }}
            onSubmitEditing={save}
            accessibilityLabel={tr("roomTasks.number", { unit })}
          />
        </View>
        <Text variant="headline" color="textMuted">
          {unit}
        </Text>
      </View>
      <View style={{ marginTop: 12 }}>
        <Field inSheet value={note} onChangeText={setNote} placeholder={tr("roomTasks.saySomethingOptional")} maxLength={LIMITS.recordNote} accessibilityLabel={tr("roomTasks.note")} />
      </View>
      <Button title={tr("roomTasks.logIt")} onPress={save} disabled={!ok} style={{ marginTop: 16 }} />
    </Sheet>
  );
});

/* ───────── 自由紀錄 ───────── */

export const NoteSheet = memo(function NoteSheet({ target, onClose, room }: { target: { task: Task; date: DateKey } | null; onClose: () => void; room: Room }) {
  const { tr } = useT();
  const actions = useActions();
  const toast = useToast();
  const [note, setNote] = useState("");
  const [last, setLast] = useState(target);
  if (target && target !== last) setLast(target);
  const t = target ?? last;
  useEffect(() => {
    if (target) setNote("");
  }, [target]);
  const save = () => {
    if (!t || !note.trim()) {
      haptics.warning();
      return;
    }
    const r = actions.addRecord({ roomId: room.id, taskId: t.task.id, value: 0, date: t.date, note: note.trim(), source: t.date === todayKey() ? "input" : "manual" });
    if (!r.ok) {
      haptics.warning();
      toast(r.error);
      return;
    }
    haptics.success();
    toast(tr("roomTasks.logged2"));
    onClose();
  };
  return (
    <Sheet open={!!target} onClose={onClose}>
      <Text variant="headline">{t?.task.title ?? tr("roomTasks.freeFormLog")}</Text>
      <Text variant="caption" color="textMuted" style={{ marginTop: 2 }}>
        {t ? dayWord(t.date) : ""}
      </Text>
      <View style={{ marginTop: 14 }}>
        <Field inSheet value={note} onChangeText={setNote} placeholder={tr("roomTasks.writeWhatYouDidToday")} maxLength={LIMITS.recordNote} counter={note.length} multiline autoFocus accessibilityLabel={tr("roomTasks.whatDidYouDoToday")} />
      </View>
      <Button title={tr("roomTasks.logIt")} onPress={save} disabled={!note.trim()} style={{ marginTop: 22 }} />
    </Sheet>
  );
});

/* ───────── 清單新增項目 ───────── */

export interface AddItemTarget {
  task: Task;
  date: DateKey;
  daily: boolean;
  /** 能不能加「給大家」的項目（共同任務的房主） */
  canShare: boolean;
  /** 一般清單：加的項目是共同的嗎 */
  sharedDefault: boolean;
}

export const AddItemSheet = memo(function AddItemSheet({ target, onClose, room, accent }: { target: AddItemTarget | null; onClose: () => void; room: Room; accent?: string }) {
  const { tr } = useT();
  const actions = useActions();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState<"day" | "every">("day");
  const [date, setDate] = useState<DateKey>(todayKey());
  const [forAll, setForAll] = useState(true);
  const [last, setLast] = useState(target);
  if (target && target !== last) setLast(target);
  const t = target ?? last;
  useEffect(() => {
    if (!target) return;
    setTitle("");
    setWhen("day");
    setDate(target.date);
    setForAll(true);
  }, [target]);

  const save = (keepOpen: boolean) => {
    if (!t) return;
    const name = title.trim().slice(0, LIMITS.itemTitle);
    if (!name) {
      haptics.warning();
      return;
    }
    const shared = t.daily ? t.canShare && forAll : t.sharedDefault;
    const r = t.daily ? actions.addChecklistItem(t.task.id, name, shared, true, when === "day" ? date : null) : actions.addChecklistItem(t.task.id, name, shared);
    if (!r.ok) {
      haptics.warning();
      toast(r.error);
      return;
    }
    haptics.light();
    toast(t.daily ? (when === "day" ? tr("roomTasks.addedTo", { dayWord: dayWord(date) }) : tr("roomTasks.addedItllShowUpEvery")) : tr("roomTasks.added"));
    setTitle("");
    if (!keepOpen) onClose();
  };

  return (
    <Sheet open={!!target} onClose={onClose}>
      <Text variant="headline">{tr("roomTasks.addItem")}</Text>
      <Text variant="caption" color="textMuted" style={{ marginTop: 2 }}>
        {t?.task.title}
      </Text>
      <View style={{ marginTop: 14 }}>
        <Field
          inSheet
          value={title}
          onChangeText={setTitle}
          placeholder={tr("roomTasks.eGMatthewChapter5")}
          maxLength={LIMITS.itemTitle}
          autoFocus
          onSubmitEditing={() => save(true)}
          submitBehavior="submit"
          returnKeyType="next"
          accessibilityLabel={tr("roomTasks.itemName")}
        />
      </View>
      {t?.daily && (
        <>
          <SectionLabel>{tr("roomTasks.whichDay")}</SectionLabel>
          <View style={styles.row}>
            <Chip label={tr("roomTasks.justThisDay")} on={when === "day"} accent={accent} onPress={() => setWhen("day")} />
            <Chip label={tr("roomTasks.everyDay3")} on={when === "every"} accent={accent} onPress={() => setWhen("every")} />
          </View>
          {when === "day" && (
            <View style={{ marginTop: 10 }}>
              <DatePickRow value={date} onChange={setDate} from={room.startDate} to={room.endDate ?? undefined} accent={accent} />
            </View>
          )}
          {t.canShare && (
            <>
              <SectionLabel>{tr("roomTasks.forWhom")}</SectionLabel>
              <View style={styles.row}>
                <Chip label={tr("roomTasks.forEveryone")} on={forAll} accent={accent} onPress={() => setForAll(true)} />
                <Chip label={tr("roomTasks.justMe2")} on={!forAll} accent={accent} onPress={() => setForAll(false)} />
              </View>
            </>
          )}
        </>
      )}
      <Button title={tr("roomTasks.addIt")} onPress={() => save(false)} disabled={!title.trim()} style={{ marginTop: 18 }} />
    </Sheet>
  );
});

/* ───────── 選單 ───────── */

function MenuRow({ icon, label, onPress, danger }: { icon: React.ReactNode; label: string; onPress: () => void; danger?: boolean }) {
  const { c } = useTheme();
  return (
    <PressableScale onPress={onPress} haptic="light" scaleTo={0.98} accessibilityLabel={label} style={[styles.menuRow, { backgroundColor: c.surfaceMuted }]}>
      {icon}
      <Text variant="bodyStrong" style={{ color: danger ? c.danger : c.text }}>
        {label}
      </Text>
    </PressableScale>
  );
}

export const TaskMenuSheet = memo(function TaskMenuSheet({
  target,
  onClose,
  onEdit,
  onOnlyDay,
  onCopy,
  onDelete,
}: {
  target: { task: Task; date: DateKey; canEdit: boolean } | null;
  onClose: () => void;
  onEdit: (task: Task) => void;
  onOnlyDay: (task: Task, date: DateKey) => void;
  onCopy: (task: Task) => void;
  onDelete: (task: Task) => void;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const [last, setLast] = useState(target);
  if (target && target !== last) setLast(target);
  const t = target ?? last;
  return (
    <Sheet open={!!target} onClose={onClose}>
      {t && (
        <>
          <Text variant="headline" numberOfLines={1}>
            {t.task.title}
          </Text>
          <View style={{ gap: 8, marginTop: 14 }}>
            {t.canEdit && <MenuRow icon={<Pencil size={20} color={c.text} />} label={tr("roomTasks.edit")} onPress={() => (onClose(), onEdit(t.task))} />}
            {t.canEdit && !t.task.onlyDate && (
              <MenuRow icon={<Pin size={20} color={c.text} />} label={tr("roomTasks.onlyOn", { dayWord: dayWord(t.date) })} onPress={() => (onClose(), onOnlyDay(t.task, t.date))} />
            )}
            <MenuRow icon={<Copy size={20} color={c.text} />} label={tr("roomTasks.copyToADay")} onPress={() => (onClose(), onCopy(t.task))} />
            {t.canEdit && <MenuRow icon={<Trash2 size={20} color={c.danger} />} label={tr("roomTasks.deleteTask")} danger onPress={() => (onClose(), onDelete(t.task))} />}
          </View>
        </>
      )}
    </Sheet>
  );
});

export const CopyDaySheet = memo(function CopyDaySheet({ task, onClose, room, accent }: { task: Task | null; onClose: () => void; room: Room; accent?: string }) {
  const { tr } = useT();
  const actions = useActions();
  const toast = useToast();
  const [date, setDate] = useState<DateKey>(todayKey());
  const [last, setLast] = useState(task);
  if (task && task !== last) setLast(task);
  const t = task ?? last;
  const copy = () => {
    if (!t) return;
    const r = actions.addTask(
      room.id,
      {
        title: t.title,
        description: t.description,
        trackingType: t.trackingType,
        targetValue: t.targetValue,
        targetPeriod: t.targetPeriod,
        unit: t.unit,
        countsTowardRoom: false,
        inputMode: t.inputMode,
        simpleCheck: t.simpleCheck,
        onlyDate: date,
        scheduleDays: [],
        timesPerWeek: null,
        isPrivate: !!t.isPrivate,
      },
      true,
    );
    if (!r.ok) {
      haptics.warning();
      toast(r.error);
      return;
    }
    haptics.success();
    toast(tr("roomTasks.addedTo2", { shortDate: shortDate(date), title: t.title }));
    onClose();
  };
  return (
    <Sheet open={!!task} onClose={onClose}>
      <Text variant="headline">{tr("roomTasks.copyToWhichDay")}</Text>
      <Text variant="caption" color="textMuted" style={{ marginTop: 2 }}>
        {tr("roomTasks.itllBecomeYourJustThat")}
      </Text>
      <View style={{ marginTop: 14 }}>
        <DatePickRow value={date} onChange={setDate} from={room.startDate} to={room.endDate ?? undefined} accent={accent} />
      </View>
      <Button title={tr("roomTasks.copyTo", { dayWord: dayWord(date) })} onPress={copy} style={{ marginTop: 18 }} />
    </Sheet>
  );
});

export const ItemMenuSheet = memo(function ItemMenuSheet({ item, onClose, room, accent }: { item: ChecklistItem | null; onClose: () => void; room: Room; accent?: string }) {
  const { tr } = useT();
  const { c } = useTheme();
  const actions = useActions();
  const toast = useToast();
  const [mode, setMode] = useState<"menu" | "rename" | "date">("menu");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState<DateKey>(todayKey());
  const [last, setLast] = useState(item);
  if (item && item !== last) setLast(item);
  const it = item ?? last;
  useEffect(() => {
    if (!item) return;
    setMode("menu");
    setTitle(item.title);
    setDate(item.planDate ?? todayKey());
  }, [item]);
  const run = (r: { ok: boolean; error?: string }, msg: string) => {
    if (!r.ok) {
      haptics.warning();
      toast(r.error ?? tr("roomTasks.couldntChangeIt"));
      return;
    }
    haptics.light();
    toast(msg);
    onClose();
  };
  return (
    <Sheet open={!!item} onClose={onClose}>
      {it && mode === "menu" && (
        <>
          <Text variant="headline" numberOfLines={2}>
            {it.title}
          </Text>
          {it.planDate && (
            <Text variant="caption" color="textMuted">
              {tr("roomTasks.scheduledFor", { dayWord: dayWord(it.planDate) })}
            </Text>
          )}
          <View style={{ gap: 8, marginTop: 14 }}>
            <MenuRow icon={<Pencil size={20} color={c.text} />} label={tr("roomTasks.rename")} onPress={() => setMode("rename")} />
            {(it.isDaily || it.planDate) && <MenuRow icon={<CalendarDays size={20} color={c.text} />} label={tr("roomTasks.changeDate")} onPress={() => setMode("date")} />}
            <MenuRow icon={<Trash2 size={20} color={c.danger} />} label={tr("roomTasks.deleteThisItem")} danger onPress={() => run(actions.deleteChecklistItem(it.id), tr("common.deleted"))} />
          </View>
        </>
      )}
      {it && mode === "rename" && (
        <>
          <Text variant="headline">{tr("roomTasks.rename")}</Text>
          <View style={{ marginTop: 12 }}>
            <Field inSheet value={title} onChangeText={setTitle} maxLength={LIMITS.itemTitle} autoFocus accessibilityLabel={tr("roomTasks.itemName")} />
          </View>
          <Button title={tr("common.save")} onPress={() => run(actions.renameChecklistItem(it.id, title.trim()), tr("roomTasks.updated2"))} disabled={!title.trim()} style={{ marginTop: 16 }} />
        </>
      )}
      {it && mode === "date" && (
        <>
          <Text variant="headline">{tr("roomTasks.moveToWhichDay")}</Text>
          <View style={{ marginTop: 12 }}>
            <DatePickRow value={date} onChange={setDate} from={room.startDate} to={room.endDate ?? undefined} accent={accent} />
          </View>
          <View style={{ gap: 10, marginTop: 16 }}>
            <Button title={tr("roomTasks.moveTo", { dayWord: dayWord(date) })} onPress={() => run(actions.setChecklistItemDate(it.id, date), tr("roomTasks.movedTo", { shortDate: shortDate(date) }))} />
            <Button title={tr("roomTasks.makeItEveryDay")} variant="secondary" onPress={() => run(actions.setChecklistItemDate(it.id, null), tr("roomTasks.makeItEveryDay"))} />
          </View>
        </>
      )}
    </Sheet>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  thumb: { width: 56, height: 56, borderRadius: radii.md },
  thumbX: { position: "absolute", top: -6, right: -6, width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  addPhoto: { width: 56, height: 56, borderRadius: radii.md, alignItems: "center", justifyContent: "center", gap: 2 },
  menuRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, paddingHorizontal: 16, borderRadius: radii.lg },
});
