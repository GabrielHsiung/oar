/**
 * 任務段的面板（一個任務段只各放一個，TasksTab 管開關）：
 * - FinishSheet：抵達（備註公開 500／私人 1000 字、照片、算進今天）；不到 1 分鐘先問
 * - NumberSheet：數量直接輸入（這次多少／做到第幾）、時間補登分鐘
 * - NoteSheet：自由紀錄「寫下今天做了什麼」
 * - AddItemSheet：清單新增項目（每日清單可選「只有這天」或「每天都有」）
 * - TaskMenuSheet：「⋯」編輯／只有這天／複製到某天／刪除
 * - ItemMenuSheet：清單項目改名／改日期／刪除
 */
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
    toast(r.minutes ? `抵達！${r.minutes} 分鐘，辛苦了 ✨` : "抵達！");
    onClose();
  };

  if (short)
    return (
      <Sheet open={open} onClose={onClose}>
        <Text variant="headline" style={{ marginBottom: 6 }}>
          才出發不到 1 分鐘，要怎麼辦？
        </Text>
        <Text variant="callout" color="textMuted" style={{ marginBottom: 18 }}>
          不到 1 分鐘的計時不會存成紀錄。
        </Text>
        <View style={{ gap: 10 }}>
          <Button title="繼續計時" onPress={onClose} />
          <Button
            title="取消這次出發"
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
      <Text variant="headline">抵達「{task?.title ?? "任務"}」</Text>
      <Text variant="caption" color="textMuted" style={{ marginTop: 2 }}>
        會算進今天
      </Text>
      <View style={[styles.row, { marginTop: 14 }]}>
        <Chip label="分享給大家" on={!priv} accent={accent} onPress={() => setPriv(false)} />
        <Chip label="只有我看得到" on={priv} accent={accent} onPress={() => setPriv(true)} />
      </View>
      <View style={{ marginTop: 12 }}>
        <Field
          inSheet
          value={note}
          onChangeText={setNote}
          placeholder={priv ? "寫給自己的心得…" : "抵達了，說一句…"}
          maxLength={max}
          counter={note.length}
          multiline
          accessibilityLabel="備註"
        />
      </View>
      <View style={[styles.row, { marginTop: 22 }]}>
        {photo ? (
          <View>
            <Image source={{ uri: photo }} style={styles.thumb} contentFit="cover" />
            <PressableScale onPress={() => setPhoto(null)} haptic="select" style={[styles.thumbX, { backgroundColor: palette.ink900 }]} accessibilityLabel="拿掉照片">
              <X size={14} color="#fff" />
            </PressableScale>
          </View>
        ) : (
          <PressableScale onPress={pick} haptic="light" style={[styles.addPhoto, { backgroundColor: c.surfaceMuted }]} accessibilityLabel="加一張照片">
            <Camera size={20} color={c.textMuted} />
            <Text variant="caption" color="textMuted">
              加照片
            </Text>
          </PressableScale>
        )}
        <View style={{ flex: 1 }}>
          <Button title="抵達 ✨" variant="primary" onPress={finish} />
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
  const unit = t.mode === "minutes" ? "分鐘" : t.task.unit;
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
      toast(`要比之前的 ${t.current ?? 0} 還多喔`);
      return;
    }
    haptics.success();
    toast(t.mode === "cumulative" ? `記好了：做到第 ${n} ${unit}` : `記好了：${n} ${unit} ✨`);
    onClose();
  };

  return (
    <Sheet open={!!target} onClose={onClose}>
      <Text variant="headline">
        {t.mode === "cumulative" ? `做到第幾${unit}？` : t.mode === "minutes" ? "補登時間" : `這次${t.task.title}多少？`}
      </Text>
      <Text variant="caption" color="textMuted" style={{ marginTop: 2 }}>
        {dayWord(t.date)}
        {t.mode === "cumulative" && t.current ? ` · 之前到第 ${t.current} ${unit}` : ""}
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
            accessibilityLabel={`數字（${unit}）`}
          />
        </View>
        <Text variant="headline" color="textMuted">
          {unit}
        </Text>
      </View>
      <View style={{ marginTop: 12 }}>
        <Field inSheet value={note} onChangeText={setNote} placeholder="說一句（選填）" maxLength={LIMITS.recordNote} accessibilityLabel="備註" />
      </View>
      <Button title="記下來" onPress={save} disabled={!ok} style={{ marginTop: 16 }} />
    </Sheet>
  );
});

/* ───────── 自由紀錄 ───────── */

export const NoteSheet = memo(function NoteSheet({ target, onClose, room }: { target: { task: Task; date: DateKey } | null; onClose: () => void; room: Room }) {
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
    toast("記下來了 ✍️");
    onClose();
  };
  return (
    <Sheet open={!!target} onClose={onClose}>
      <Text variant="headline">{t?.task.title ?? "自由紀錄"}</Text>
      <Text variant="caption" color="textMuted" style={{ marginTop: 2 }}>
        {t ? dayWord(t.date) : ""}
      </Text>
      <View style={{ marginTop: 14 }}>
        <Field inSheet value={note} onChangeText={setNote} placeholder="寫下今天做了什麼" maxLength={LIMITS.recordNote} counter={note.length} multiline autoFocus accessibilityLabel="今天做了什麼" />
      </View>
      <Button title="記下來" onPress={save} disabled={!note.trim()} style={{ marginTop: 22 }} />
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
    toast(t.daily ? (when === "day" ? `加到 ${dayWord(date)}了` : "加好了，每天都有") : "加好了");
    setTitle("");
    if (!keepOpen) onClose();
  };

  return (
    <Sheet open={!!target} onClose={onClose}>
      <Text variant="headline">新增項目</Text>
      <Text variant="caption" color="textMuted" style={{ marginTop: 2 }}>
        {t?.task.title}
      </Text>
      <View style={{ marginTop: 14 }}>
        <Field
          inSheet
          value={title}
          onChangeText={setTitle}
          placeholder="例如：馬太福音 5 章"
          maxLength={LIMITS.itemTitle}
          autoFocus
          onSubmitEditing={() => save(true)}
          submitBehavior="submit"
          returnKeyType="next"
          accessibilityLabel="項目名稱"
        />
      </View>
      {t?.daily && (
        <>
          <SectionLabel>哪一天</SectionLabel>
          <View style={styles.row}>
            <Chip label="只有這天" on={when === "day"} accent={accent} onPress={() => setWhen("day")} />
            <Chip label="每天都有" on={when === "every"} accent={accent} onPress={() => setWhen("every")} />
          </View>
          {when === "day" && (
            <View style={{ marginTop: 10 }}>
              <DatePickRow value={date} onChange={setDate} from={room.startDate} to={room.endDate ?? undefined} accent={accent} />
            </View>
          )}
          {t.canShare && (
            <>
              <SectionLabel>給誰</SectionLabel>
              <View style={styles.row}>
                <Chip label="給大家" on={forAll} accent={accent} onPress={() => setForAll(true)} />
                <Chip label="只有我" on={!forAll} accent={accent} onPress={() => setForAll(false)} />
              </View>
            </>
          )}
        </>
      )}
      <Button title="加進去" onPress={() => save(false)} disabled={!title.trim()} style={{ marginTop: 18 }} />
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
            {t.canEdit && <MenuRow icon={<Pencil size={20} color={c.text} />} label="編輯" onPress={() => (onClose(), onEdit(t.task))} />}
            {t.canEdit && !t.task.onlyDate && (
              <MenuRow icon={<Pin size={20} color={c.text} />} label={`只有${dayWord(t.date)}`} onPress={() => (onClose(), onOnlyDay(t.task, t.date))} />
            )}
            <MenuRow icon={<Copy size={20} color={c.text} />} label="複製到某天" onPress={() => (onClose(), onCopy(t.task))} />
            {t.canEdit && <MenuRow icon={<Trash2 size={20} color={c.danger} />} label="刪除任務" danger onPress={() => (onClose(), onDelete(t.task))} />}
          </View>
        </>
      )}
    </Sheet>
  );
});

export const CopyDaySheet = memo(function CopyDaySheet({ task, onClose, room, accent }: { task: Task | null; onClose: () => void; room: Room; accent?: string }) {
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
    toast(`${shortDate(date)} 多了「${t.title}」`);
    onClose();
  };
  return (
    <Sheet open={!!task} onClose={onClose}>
      <Text variant="headline">複製到哪一天？</Text>
      <Text variant="caption" color="textMuted" style={{ marginTop: 2 }}>
        會變成你的「這天就好」任務
      </Text>
      <View style={{ marginTop: 14 }}>
        <DatePickRow value={date} onChange={setDate} from={room.startDate} to={room.endDate ?? undefined} accent={accent} />
      </View>
      <Button title={`複製到 ${dayWord(date)}`} onPress={copy} style={{ marginTop: 18 }} />
    </Sheet>
  );
});

export const ItemMenuSheet = memo(function ItemMenuSheet({ item, onClose, room, accent }: { item: ChecklistItem | null; onClose: () => void; room: Room; accent?: string }) {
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
      toast(r.error ?? "沒有改成功");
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
              排在 {dayWord(it.planDate)}
            </Text>
          )}
          <View style={{ gap: 8, marginTop: 14 }}>
            <MenuRow icon={<Pencil size={20} color={c.text} />} label="改名字" onPress={() => setMode("rename")} />
            {(it.isDaily || it.planDate) && <MenuRow icon={<CalendarDays size={20} color={c.text} />} label="改日期" onPress={() => setMode("date")} />}
            <MenuRow icon={<Trash2 size={20} color={c.danger} />} label="刪除這項" danger onPress={() => run(actions.deleteChecklistItem(it.id), "刪掉了")} />
          </View>
        </>
      )}
      {it && mode === "rename" && (
        <>
          <Text variant="headline">改名字</Text>
          <View style={{ marginTop: 12 }}>
            <Field inSheet value={title} onChangeText={setTitle} maxLength={LIMITS.itemTitle} autoFocus accessibilityLabel="項目名稱" />
          </View>
          <Button title="儲存" onPress={() => run(actions.renameChecklistItem(it.id, title.trim()), "改好了")} disabled={!title.trim()} style={{ marginTop: 16 }} />
        </>
      )}
      {it && mode === "date" && (
        <>
          <Text variant="headline">排到哪一天？</Text>
          <View style={{ marginTop: 12 }}>
            <DatePickRow value={date} onChange={setDate} from={room.startDate} to={room.endDate ?? undefined} accent={accent} />
          </View>
          <View style={{ gap: 10, marginTop: 16 }}>
            <Button title={`移到 ${dayWord(date)}`} onPress={() => run(actions.setChecklistItemDate(it.id, date), `移到 ${shortDate(date)} 了`)} />
            <Button title="改成每天都有" variant="secondary" onPress={() => run(actions.setChecklistItemDate(it.id, null), "改成每天都有")} />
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
