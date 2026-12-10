"use client";

import { CalendarPlus, ClipboardPaste, Plus, Table2, TriangleAlert, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { addDays, eachDay, formatDateShort, fromDateKey, toDateKey, todayKey } from "@/lib/dates";
import { formatAmount, formatNumber } from "@/lib/format";
import { cumulativeUpTo } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { DateKey, PrototypeState, Room, Task } from "@/lib/types";
import { useCelebrateArm } from "./celebration";
import { reachVerb } from "./meta";

/* ───────── 解析 ───────── */

export interface BulkEntry {
  date: DateKey;
  value: number;
  note: string;
}

interface Range {
  min: DateKey;
  max: DateKey;
  today: DateKey;
}

const DATE_RE = /^(今天|昨天|前天|\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{4}年\d{1,2}月\d{1,2}日?|\d{1,2}月\d{1,2}日?|\d{1,2}[/-]\d{1,2})/;

function makeKey(y: number, m: number, d: number): DateKey | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(y, m - 1, d);
  if (date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return toDateKey(date);
}

/** 「12/1」「12-1」「2026-12-03」「12月1日」「昨天」「前天」→ DateKey；沒寫年份推算成最近的過去日期 */
export function parseDateToken(token: string, today: DateKey): DateKey | null {
  if (token === "今天") return today;
  if (token === "昨天") return addDays(today, -1);
  if (token === "前天") return addDays(today, -2);
  const nums = token.match(/\d+/g)?.map(Number) ?? [];
  if (nums.length === 3) return makeKey(nums[0], nums[1], nums[2]);
  if (nums.length === 2) {
    const y = fromDateKey(today).getFullYear();
    const key = makeKey(y, nums[0], nums[1]);
    if (!key) return null;
    return key > today ? makeKey(y - 1, nums[0], nums[1]) : key;
  }
  return null;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** 解析數值（時間型支援「1小時30分」「1.5h」「45分」）；回傳數值與剩下的文字 */
function parseValue(rest: string, task: Task): { value: number; note: string } | null {
  const i = rest.search(/\d/);
  if (i < 0) return null;
  const tail = rest.slice(i);
  if (task.trackingType === "time") {
    const dur = tail.match(/^(\d+(?:\.\d+)?)\s*(?:小時|時|hrs?(?![a-z])|h(?![a-z]))\s*(?:(\d+(?:\.\d+)?)\s*(?:分鐘|分|mins?(?![a-z])|m(?![a-z]))?)?/i);
    if (dur) return { value: Number(dur[1]) * 60 + Number(dur[2] ?? 0), note: tail.slice(dur[0].length) };
    const min = tail.match(/^(\d+(?:\.\d+)?)\s*(?:分鐘|分|mins?(?![a-z])|m(?![a-z]))?/i)!;
    return { value: Number(min[1]), note: tail.slice(min[0].length) };
  }
  const unit = task.unit ? `(?:${escape(task.unit)})?` : "";
  const num = tail.match(new RegExp(`^(\\d+(?:\\.\\d+)?)\\s*${unit}`))!;
  return { value: Number(num[1]), note: tail.slice(num[0].length) };
}

/** 日期範圍檢查，回傳錯誤訊息或 null */
function dateError(date: DateKey, r: Range): string | null {
  if (date > r.today) return "未來的日期";
  if (date < r.min) return "旅程還沒開始";
  if (date > r.max) return "旅程已結束";
  return null;
}

export interface ParsedLine {
  line: string;
  entry?: BulkEntry;
  error?: string;
}

/** 貼上的多行文字 → 每行一筆 */
export function parseBulkText(text: string, task: Task, r: Range): ParsedLine[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const m = line.match(DATE_RE);
      if (!m) return { line, error: "看不懂日期" };
      const date = parseDateToken(m[1], r.today);
      if (!date) return { line, error: "看不懂日期" };
      const err = dateError(date, r);
      if (err) return { line, error: err };
      const v = parseValue(line.slice(m[0].length), task);
      if (!v || !Number.isFinite(v.value)) return { line, error: "沒有數字" };
      const note = v.note.replace(/^[\s,，、:：;；\-]+/, "").trim().slice(0, 200);
      return { line, entry: { date, value: Math.round(v.value * 10) / 10, note } };
    });
}

/* ───────── 預覽：照 addRecords 的規則模擬 ───────── */

interface Preview {
  /** 實際會存的量 */
  amount: number;
  skip: boolean;
}

function simulate(s: PrototypeState, task: Task, userId: string, entries: BulkEntry[], cumulative: boolean): Preview[] {
  const order = entries.map((e, i) => ({ e, i })).sort((a, b) => a.e.date.localeCompare(b.e.date));
  const out: Preview[] = new Array(entries.length);
  const added: { date: DateKey; value: number }[] = [];
  for (const { e, i } of order) {
    let amount = e.value;
    if (cumulative) {
      const upTo = cumulativeUpTo(s, task.id, userId, e.date) + added.filter((a) => a.date <= e.date).reduce((acc, a) => acc + a.value, 0);
      amount = e.value - upTo;
    }
    amount = Math.round(amount * 10) / 10;
    const skip = !(amount > 0) || (task.trackingType === "time" && amount > 24 * 60);
    if (!skip) added.push({ date: e.date, value: amount });
    out[i] = { amount, skip };
  }
  return out;
}

/* ───────── 元件 ───────── */

interface Row {
  id: number;
  date: DateKey;
  value: string;
  note: string;
}

/**
 * 一次補登多天：
 * - 表格：一列一天（日期＋數值＋備註），預設帶出最近沒有紀錄的幾天
 * - 貼上：「12/1 42」「12/2 56」「2026-12-03 70頁」多行文字，即時解析
 * 累計型（做到第幾）的數值是「讀到第幾」，預覽換算成每天的量。
 */
export function BulkRecordSheet({ open, onClose, room, task }: { open: boolean; onClose: () => void; room: Room; task: Task }) {
  return (
    <Sheet open={open} onClose={onClose} title={`一次補登・${task.title}`}>
      {open && <BulkForm room={room} task={task} onDone={onClose} />}
    </Sheet>
  );
}

let rowSeq = 0;

function BulkForm({ room, task, onDone }: { room: Room; task: Task; onDone: () => void }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const arm = useCelebrateArm();
  const me = state.currentUserId;
  const today = todayKey();
  const max = room.endDate !== null && room.endDate < today ? room.endDate : today;
  const range: Range = { min: room.startDate, max, today };
  const cumulative = task.trackingType === "quantity" && task.inputMode === "cumulative";
  const unit = task.trackingType === "time" ? "分鐘" : task.unit;
  const valueLabel = cumulative ? `${reachVerb(unit)}到第幾 ${unit}` : task.trackingType === "time" ? "分鐘" : `數量（${unit}）`;

  const recordedDays = useMemo(
    () => new Set(state.records.filter((r) => r.taskId === task.id && r.userId === me).map((r) => r.recordDate)),
    [state.records, task.id, me],
  );
  /** 從最近往前，沒有紀錄的日期 */
  const missing = useMemo(
    () => (max < room.startDate ? [] : eachDay(room.startDate, max).filter((d) => !recordedDays.has(d)).reverse()),
    [room.startDate, max, recordedDays],
  );

  const [mode, setMode] = useState<"table" | "paste">("table");
  const [rows, setRows] = useState<Row[]>(() => {
    const days = (missing.length ? missing.slice(0, 3) : [max]).sort();
    return days.map((date) => ({ id: ++rowSeq, date, value: "", note: "" }));
  });
  const [text, setText] = useState("");

  const addRow = () => {
    const used = new Set(rows.map((r) => r.date));
    const next = missing.find((d) => !used.has(d)) ?? (used.has(max) ? addDays(rows[0]?.date ?? max, -1) : max);
    setRows((rs) => [...rs, { id: ++rowSeq, date: next < room.startDate ? room.startDate : next, value: "", note: "" }].sort((a, b) => a.date.localeCompare(b.date)));
  };
  const patchRow = (id: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  /* 表格列 → 筆數與錯誤 */
  const tableParsed = rows.map((r) => {
    if (r.value.trim() === "") return { row: r, empty: true as const };
    const value = Number(r.value);
    const err = !r.date ? "選日期" : dateError(r.date, range) ?? (!Number.isFinite(value) ? "數字不對" : null);
    return err ? { row: r, error: err } : { row: r, entry: { date: r.date, value, note: r.note.trim() } as BulkEntry };
  });
  const pasteParsed = useMemo(() => parseBulkText(text, task, range), [text, task, range.min, range.max, range.today]); // eslint-disable-line react-hooks/exhaustive-deps

  const entries: BulkEntry[] =
    mode === "table"
      ? tableParsed.flatMap((p) => ("entry" in p && p.entry ? [p.entry] : []))
      : pasteParsed.flatMap((p) => (p.entry ? [p.entry] : []));
  const previews = simulate(state, task, me, entries, cumulative);
  const previewOf = new Map(entries.map((e, i) => [e, previews[i]]));
  const willAdd = previews.filter((p) => !p.skip).length;

  const show = (n: number) => (task.trackingType === "time" ? formatAmount(n, "分鐘") : formatAmount(n, unit));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!willAdd) return;
    arm();
    const r = actions.addRecords({
      roomId: room.id,
      taskId: task.id,
      entries: entries.map((x) => ({ date: x.date, value: x.value, note: x.note })),
      cumulative,
    });
    const skipped = r.skipped?.length ? `，略過 ${[...new Set(r.skipped)].map((d) => formatDateShort(d)).join("、")}` : "";
    if (!r.ok) {
      toast(`${r.error}${skipped}`, "error");
      return;
    }
    toast(`補登了 ${r.added ?? willAdd} 天${skipped}`, r.skipped?.length ? "info" : "success");
    onDone();
  };

  const tab = (value: "table" | "paste", Icon: typeof Table2, label: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={mode === value}
      onClick={() => setMode(value)}
      className={cn(
        "flex h-12 flex-1 items-center justify-center gap-2 rounded-full text-[15px] font-semibold transition-transform active:scale-95",
        mode === value ? "bg-white text-ink-900 shadow-[var(--shadow-card)]" : "text-ink-500",
      )}
    >
      <Icon size={18} aria-hidden />
      {label}
    </button>
  );

  /** 一筆的預覽小字 */
  const previewText = (p: Preview | undefined) => {
    if (!p) return null;
    if (p.skip)
      return (
        <span className="inline-flex items-center gap-1 text-coral-700">
          <TriangleAlert size={13} aria-hidden />
          {cumulative ? "沒有比之前多，會略過" : "會略過"}
        </span>
      );
    return <span className="text-leaf-600">+{show(p.amount)}</span>;
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div role="radiogroup" aria-label="輸入方式" className="flex gap-1 rounded-full bg-sand-100 p-1">
        {tab("table", Table2, "一天一列")}
        {tab("paste", ClipboardPaste, "貼上文字")}
      </div>

      {mode === "table" ? (
        <div className="space-y-2">
          <div className="flex items-center gap-2 px-1 text-[12px] font-medium text-ink-500">
            <span className="w-[9.5rem] shrink-0">日期</span>
            <span className="min-w-0 flex-1 truncate">{valueLabel}</span>
          </div>
          <ul className="space-y-2">
            {tableParsed.map((p) => {
              const r = p.row;
              const pv = "entry" in p && p.entry ? previewOf.get(p.entry) : undefined;
              const error = "error" in p ? p.error : undefined;
              return (
                <li key={r.id} className={cn("rounded-2xl bg-white p-2 shadow-[var(--shadow-card)]", error && "ring-2 ring-coral-400")}>
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      aria-label="日期"
                      min={room.startDate}
                      max={max}
                      value={r.date}
                      onChange={(e) => patchRow(r.id, { date: e.target.value })}
                      className="tabular h-12 w-[9.5rem] shrink-0 rounded-xl bg-sand-100 px-2 text-[15px] text-ink-900 focus:outline-none focus:ring-2 focus:ring-sea-400"
                    />
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      aria-label={`${formatDateShort(r.date)} ${valueLabel}`}
                      placeholder="0"
                      value={r.value}
                      onChange={(e) => patchRow(r.id, { value: e.target.value })}
                      className="tabular h-12 min-w-0 flex-1 rounded-xl bg-sand-100 px-3 text-center text-[17px] font-semibold text-ink-900 focus:outline-none focus:ring-2 focus:ring-sea-400 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <button
                      type="button"
                      aria-label={`刪除 ${formatDateShort(r.date)}`}
                      onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}
                      className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-ink-500 transition-transform active:scale-95"
                    >
                      <X size={18} />
                    </button>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      aria-label={`${formatDateShort(r.date)} 備註`}
                      placeholder="備註（選填）"
                      maxLength={200}
                      value={r.note}
                      onChange={(e) => patchRow(r.id, { note: e.target.value })}
                      className="h-12 min-w-0 flex-1 rounded-full bg-sand-100 px-4 text-[14px] text-ink-900 placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-sea-400"
                    />
                    <span className="tabular w-24 shrink-0 text-right text-[13px] font-semibold">
                      {error ? <span className="text-coral-700">{error}</span> : previewText(pv)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            onClick={addRow}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-sand-300 text-[15px] font-semibold text-ink-700 transition-transform active:scale-[0.98]"
          >
            <Plus size={18} aria-hidden />
            新增一天
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <textarea
            aria-label="貼上紀錄，一行一天"
            rows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              cumulative
                ? `12/1 42\n12/2 56\n昨天 70 ${unit}`
                : task.trackingType === "time"
                  ? "12/1 30\n12/2 1小時15分\n昨天 45 分"
                  : `12/1 10\n12/2 12\n昨天 8 ${unit}`
            }
            className="tabular w-full rounded-2xl bg-white px-4 py-3 text-[15px] leading-relaxed text-ink-900 ring-1 ring-line placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-sea-400"
          />
          <p className="px-1 text-[12px] text-ink-500">
            日期：12/1、12-1、2026-12-01、昨天、前天{cumulative ? `；數字是${reachVerb(unit)}到第幾 ${unit}` : ""}
          </p>
          {pasteParsed.length > 0 && (
            <ul aria-label="預覽" className="divide-y divide-line overflow-hidden rounded-2xl bg-white shadow-[var(--shadow-card)]">
              {pasteParsed.map((p, i) => {
                const pv = p.entry ? previewOf.get(p.entry) : undefined;
                return (
                  <li key={i} className={cn("flex min-h-12 items-center gap-3 px-4 py-2", p.error && "bg-coral-100")}>
                    {p.entry ? (
                      <>
                        <span className="tabular w-12 shrink-0 text-[15px] font-bold text-ink-900">{formatDateShort(p.entry.date)}</span>
                        <span className="min-w-0 flex-1 truncate text-[14px] text-ink-700">
                          <span className="tabular font-semibold text-ink-900">
                            {cumulative ? `第 ${formatNumber(p.entry.value)} ${unit}` : show(p.entry.value)}
                          </span>
                          {p.entry.note && <span className="text-ink-500">・{p.entry.note}</span>}
                        </span>
                        <span className="tabular shrink-0 text-[13px] font-semibold">{previewText(pv)}</span>
                      </>
                    ) : (
                      <>
                        <TriangleAlert size={16} className="shrink-0 text-coral-700" aria-hidden />
                        <span className="min-w-0 flex-1 truncate text-[14px] text-coral-700">{p.line}</span>
                        <span className="shrink-0 text-[12px] font-semibold text-coral-700">{p.error}</span>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      <Button type="submit" block size="lg" disabled={!willAdd}>
        <CalendarPlus size={20} />
        {willAdd ? `補登 ${willAdd} 天` : "補登"}
      </Button>
    </form>
  );
}
