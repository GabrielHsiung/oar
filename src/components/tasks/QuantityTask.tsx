"use client";

import { BookmarkCheck, Check, Hash, History, Minus, Plus, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { Pill } from "@/components/ui/App";
import { cn } from "@/lib/cn";
import { formatDateShort, todayKey } from "@/lib/dates";
import { formatAmount, formatNumber } from "@/lib/format";
import { cumulativeDelta, cumulativeUpTo, taskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { DateKey, Room, Task } from "@/lib/types";
import { useCelebrateArm } from "./celebration";
import { reachVerb } from "./meta";
import { NotePhotoRow } from "./PhotoField";
import { RecordEditSheet } from "./RecordEditSheet";
import { RecordRow, RecordsToggle } from "./RecordRow";
import { RoundButton, TaskCard } from "./TaskCard";

/** 快選步進依目標大小調整 */
function quickSteps(target: number): number[] {
  if (target <= 5) return [1, 2, 3];
  if (target <= 50) return [1, 5, 10];
  if (target <= 200) return [5, 10, 20];
  return [10, 50, 100];
}

const parse = (s: string) => (s.trim() === "" ? NaN : Number(s.trim()));


/**
 * D-3 數量型任務：步進器輸入本次數量（可附小備忘＋照片）、累積、修改或刪除自己的紀錄。
 * v4：date 是選到的那一天；inputMode = "cumulative" 時輸入「讀到第幾頁」，用 cumulativeDelta 換算成這次的量。
 */
export function QuantityTask({ room, task, readOnly, date = todayKey() }: { room: Room; task: Task; readOnly: boolean; date?: DateKey }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const arm = useCelebrateArm();
  const me = state.currentUserId;
  const isToday = date === todayKey();
  const cumulative = task.inputMode === "cumulative";
  const verb = reachVerb(task.unit);
  const p = taskDayProgress(state, task, me, date);
  const reached = cumulative ? cumulativeUpTo(state, task.id, me, date) : 0;
  const records = [...p.records].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const listId = `records-${task.id}`;

  /** 累計型：預設帶「目前累計＋每日目標」 */
  const [amount, setAmount] = useState(() => (cumulative ? String(Math.round((reached + Math.max(0, p.target)) * 10) / 10 || "") : ""));
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [listOpen, setListOpen] = useState(readOnly);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = editingId ? state.records.find((r) => r.id === editingId) : undefined;

  const input = parse(amount);
  const current = Number.isFinite(input) ? input : 0;
  /** 實際要存的量 */
  const value = cumulative ? (Number.isFinite(input) ? cumulativeDelta(state, task.id, me, date, input) : NaN) : input;
  const valid = Number.isFinite(value) && value > 0;
  const backwards = cumulative && Number.isFinite(input) && !valid;
  const dayWord = isToday ? "今天" : formatDateShort(date);
  const step = (n: number) => {
    const next = Math.max(0, Math.round((current + n) * 10) / 10);
    setAmount(next === 0 ? "" : String(next));
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (uploading) return;
    if (backwards) {
      toast("比上次少，確認一下數字", "error");
      return;
    }
    if (!valid) return;
    const stored = Math.round(value * 10) / 10;
    arm();
    const r = actions.addRecord({ roomId: room.id, taskId: task.id, value: stored, date, note, photo, source: isToday ? "input" : "manual" });
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    toast(
      cumulative
        ? `${verb}到第 ${formatNumber(input)} ${task.unit}（+${formatNumber(stored)}）`
        : `${isToday ? "" : `${dayWord} `}已記錄 ${formatAmount(stored, task.unit)}`,
      "success",
    );
    setAmount(cumulative ? String(Math.round((input + Math.max(0, p.target)) * 10) / 10) : "");
    setNote("");
    setPhoto(null);
    if (note.trim() || photo) setListOpen(true);
  };

  return (
    <TaskCard room={room} task={task} value={p.value} target={p.target} ratio={p.ratio} done={p.done} readOnly={readOnly}>
      {cumulative && (
        <div className="mb-3 flex">
          <Pill icon={BookmarkCheck} tone="sea">
            <span className="tabular">
              已{verb}到第 {formatNumber(reached)} {task.unit}
            </span>
          </Pill>
        </div>
      )}
      {!readOnly && (
        <form onSubmit={add}>
          {/* 步進器：− 大數字 ＋ */}
          <div className="flex items-center gap-3">
            <RoundButton icon={Minus} label="減少" size={56} variant="soft" onClick={() => step(-1)} disabled={current <= 0} />
            <label htmlFor={`qty-${task.id}`} className="flex min-w-0 flex-1 flex-col items-center">
              {cumulative ? (
                <span className="text-[12px] font-medium text-ink-500">{verb}到第</span>
              ) : (
                <span className="sr-only">這次完成多少{task.unit}</span>
              )}
              <input
                id={`qty-${task.id}`}
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                placeholder="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="tabular h-14 w-full rounded-2xl bg-transparent text-center text-[40px] leading-none font-bold text-ink-900 placeholder:text-ink-300 focus:bg-sand-50 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
              <span className="text-[12px] font-medium text-ink-500">{task.unit}</span>
            </label>
            <RoundButton icon={Plus} label="增加" size={56} variant="soft" onClick={() => step(1)} />
          </div>

          {/* 累計型：即時換算 */}
          {cumulative && Number.isFinite(input) && (
            <p
              aria-live="polite"
              className={cn(
                "tabular mt-2 flex items-center justify-center gap-1 text-[14px] font-semibold",
                backwards ? "text-coral-700" : "text-leaf-600",
              )}
            >
              {backwards ? (
                <>
                  <TriangleAlert size={15} aria-hidden />
                  比上次少，確認一下數字
                </>
              ) : (
                `${dayWord} +${formatNumber(value)} ${task.unit}`
              )}
            </p>
          )}

          {/* 快選 */}
          <div className="mt-3 flex items-center gap-2">
            {quickSteps(p.target).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => step(n)}
                className="tabular h-12 flex-1 rounded-full bg-sea-50 text-[15px] font-semibold text-sea-600 transition-transform active:scale-95"
              >
                +{n}
              </button>
            ))}
          </div>

          {/* 小備忘＋照片＋送出 */}
          <div className="mt-3">
            <NotePhotoRow
              note={note}
              onNote={setNote}
              photo={photo}
              onPhoto={setPhoto}
              onBusyChange={setUploading}
              roomId={room.id}
              userId={me}
              trailing={
                <RoundButton
                  icon={Check}
                  type="submit"
                  label={uploading ? "照片上傳中" : valid ? `記錄 ${formatAmount(value, task.unit)}` : "記錄"}
                  size={56}
                  variant={valid && !uploading ? "leaf" : "soft"}
                  iconSize={26}
                  disabled={!valid || uploading}
                />
              }
            />
          </div>
        </form>
      )}

      {records.length > 0 && (
        <div className={cn(!readOnly && "mt-3")}>
          <RecordsToggle
            id={listId}
            icon={History}
            count={records.length}
            total={formatAmount(p.value, task.unit)}
            open={listOpen}
            onToggle={() => setListOpen((v) => !v)}
          />
          {listOpen && (
            <ul id={listId} className="mt-2 divide-y divide-line">
              {records.map((r) => (
                <RecordRow
                  key={r.id}
                  icon={Hash}
                  createdAt={r.createdAt}
                  source={r.recordSource}
                  amount={formatAmount(r.value, task.unit)}
                  note={r.note}
                  photo={r.photo}
                  onEdit={readOnly ? undefined : () => setEditingId(r.id)}
                />
              ))}
            </ul>
          )}
        </div>
      )}
      {readOnly && records.length === 0 && <p className="text-[13px] text-ink-500">{isToday ? "今天" : "這天"}沒有紀錄</p>}

      {!readOnly && <RecordEditSheet open={editing !== undefined} onClose={() => setEditingId(null)} record={editing} task={task} />}
    </TaskCard>
  );
}
