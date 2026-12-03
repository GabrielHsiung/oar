"use client";

import { CalendarRange, Check, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { addDays, diffDays, fromDateKey } from "@/lib/dates";
import { usePrototype } from "@/lib/store/prototype-store";
import type { DateKey, Room, Task } from "@/lib/types";
import { SwitchRow } from "./SchedulePicker";

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

export interface ParsedPlan {
  /** 日期 → 那天的項目（依日期排序） */
  days: { date: DateKey; items: string[] }[];
  /** 讀不懂的行 */
  errors: { line: number; text: string; reason: string }[];
  total: number;
}

const pad = (n: number) => String(n).padStart(2, "0");

function validDate(y: number, m: number, d: number): DateKey | null {
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

const isWeekend = (d: DateKey) => {
  const w = fromDateKey(d).getDay();
  return w === 0 || w === 6;
};

/**
 * 把貼上的計畫文字轉成「日期 → 項目」：
 * - 一行一天，從 start 起連續排（skipWeekends 跳過六日）："太 1"
 * - 行首寫日期就排那天："12/5 太 3-4"、"2026-12-05 太 3"、"12月5日 太 3"、"第 3 天 太 5"（旅程第 3 天）
 * - 同一天多個項目用「、」「；」分開
 */
export function parsePlan(text: string, start: DateKey, roomStart: DateKey, skipWeekends: boolean): ParsedPlan {
  const map = new Map<DateKey, string[]>();
  const errors: ParsedPlan["errors"] = [];
  let cursor = start;
  const nextCursor = () => {
    if (skipWeekends) while (isWeekend(cursor)) cursor = addDays(cursor, 1);
    const d = cursor;
    cursor = addDays(cursor, 1);
    return d;
  };
  const startYear = fromDateKey(start).getFullYear();

  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    let date: DateKey | null = null;
    let rest = line;
    let m: RegExpMatchArray | null;
    if ((m = line.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:\s+|[:：]\s*)(.*)$/))) {
      date = validDate(+m[1], +m[2], +m[3]);
      rest = m[4];
      if (!date) return errors.push({ line: i + 1, text: line, reason: "日期不存在" });
    } else if ((m = line.match(/^(\d{1,2})(?:\/|月)(\d{1,2})日?(?:\s+|[:：]\s*)(.*)$/))) {
      // 沒寫年份：用開始日那年；如果比開始日早兩個月以上，當成明年
      let y = startYear;
      date = validDate(y, +m[1], +m[2]);
      if (date && diffDays(date, start) > 60) {
        y += 1;
        date = validDate(y, +m[1], +m[2]);
      }
      rest = m[3];
      if (!date) return errors.push({ line: i + 1, text: line, reason: "日期不存在" });
    } else if ((m = line.match(/^第\s*(\d{1,3})\s*[天日](?:\s+|[:：]\s*)?(.*)$/))) {
      const n = +m[1];
      if (n < 1) return errors.push({ line: i + 1, text: line, reason: "天數要從 1 開始" });
      date = addDays(roomStart, n - 1);
      rest = m[2];
    } else if (/^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}(\/|月)\d{1,2}日?|第\s*\d{1,3}\s*[天日])[:：]?$/.test(line)) {
      return errors.push({ line: i + 1, text: line, reason: "日期後面沒有內容" });
    } else {
      date = nextCursor();
    }
    const items = rest
      .split(/[、；;]/)
      .map((x) => x.trim().slice(0, 200))
      .filter(Boolean);
    if (!items.length) return errors.push({ line: i + 1, text: line, reason: "日期後面沒有內容" });
    map.set(date, [...(map.get(date) ?? []), ...items]);
  });

  const days = [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, items]) => ({ date, items }));
  return { days, errors, total: days.reduce((a, d) => a + d.items.length, 0) };
}

/** 房主（或個人任務的主人）貼上整份每日計畫 */
export function PlanImportSheet({ open, onClose, room, task }: { open: boolean; onClose: () => void; room: Room; task: Task | null }) {
  return (
    <Sheet open={open} onClose={onClose} title={task ? `排每日計畫・${task.title}` : "排每日計畫"}>
      {open && task && <PlanImportForm room={room} task={task} onDone={onClose} />}
    </Sheet>
  );
}

function PlanImportForm({ room, task, onDone }: { room: Room; task: Task; onDone: () => void }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const [start, setStart] = useState<DateKey>(room.startDate);
  const [text, setText] = useState("");
  const [skipWeekends, setSkipWeekends] = useState(false);
  const shared = task.ownerId === null;
  const existing = state.checklistItems.filter(
    (c) => c.taskId === task.id && c.planDate !== null && (shared ? c.userId === null : c.userId === state.currentUserId),
  );
  const [replace, setReplace] = useState(false);

  const parsed = useMemo(() => parsePlan(text, start || room.startDate, room.startDate, skipWeekends), [text, start, room.startDate, skipWeekends]);
  const outside = (d: DateKey) => d < room.startDate || (room.endDate !== null && d > room.endDate);
  const outsideCount = parsed.days.filter((d) => outside(d.date)).length;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsed.total) return;
    if (replace) for (const it of existing) actions.deleteChecklistItem(it.id);
    const r = actions.addPlanItems(
      task.id,
      parsed.days.flatMap((d) => d.items.map((title) => ({ date: d.date, title }))),
      shared,
    );
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    toast(`排好了 ${parsed.days.length} 天、${r.added ?? parsed.total} 項`, "success");
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <p className="text-[13px] leading-relaxed text-ink-500">
        一行是一天，從開始日往後排。同一天有好幾項用「、」分開。也可以在行首寫日期：
        <span className="font-medium text-ink-700">12/5 太 3</span>、<span className="font-medium text-ink-700">2026-12-05 太 3</span>、
        <span className="font-medium text-ink-700">第 3 天 太 5</span>（旅程第 3 天）。
      </p>

      <Field label="從哪一天開始" htmlFor="plan-start">
        <Input
          id="plan-start"
          type="date"
          value={start}
          onChange={(e) => setStart(e.target.value || room.startDate)}
          className="h-12"
        />
      </Field>

      <SwitchRow
        icon={CalendarRange}
        title="跳過週末"
        hint="一行一天時，週六、週日不排"
        checked={skipWeekends}
        onChange={setSkipWeekends}
      />

      <Field label="計畫內容" htmlFor="plan-text">
        <Textarea
          id="plan-text"
          rows={7}
          placeholder={"太 1\n太 2\n太 3、詩 1\n12/10 太 4-5"}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="font-medium"
        />
      </Field>

      {parsed.errors.length > 0 && (
        <ul className="space-y-1 rounded-2xl bg-coral-100 px-3.5 py-2.5 text-[13px] text-coral-700">
          {parsed.errors.map((er) => (
            <li key={er.line} className="flex gap-1.5">
              <TriangleAlert size={14} className="mt-0.5 shrink-0" aria-hidden />
              <span className="min-w-0 break-words">
                第 {er.line} 行「{er.text}」：{er.reason}，不會加入
              </span>
            </li>
          ))}
        </ul>
      )}

      {parsed.days.length > 0 && (
        <div>
          <p className="mb-1.5 text-[15px] font-semibold text-ink-700">
            預覽：<span className="tabular">{parsed.days.length}</span> 天、<span className="tabular">{parsed.total}</span> 項
          </p>
          <ol className="max-h-64 divide-y divide-line overflow-y-auto rounded-2xl bg-white ring-1 ring-line">
            {parsed.days.map((d) => {
              const dt = fromDateKey(d.date);
              const out = outside(d.date);
              return (
                <li key={d.date} className="flex gap-3 px-3.5 py-2.5">
                  <span className={cn("w-[76px] shrink-0 text-[13px] leading-5", out ? "text-coral-700" : "text-ink-500")}>
                    <span className="block font-semibold text-ink-700 tabular">
                      {out ? "旅程外" : `第 ${diffDays(room.startDate, d.date) + 1} 天`}
                    </span>
                    <span className="tabular">
                      {dt.getMonth() + 1}/{dt.getDate()}（{WEEKDAYS[dt.getDay()]}）
                    </span>
                  </span>
                  <span className="min-w-0 flex-1 text-[15px] leading-5 break-words text-ink-900">{d.items.join("、")}</span>
                </li>
              );
            })}
          </ol>
          {outsideCount > 0 && (
            <p className="mt-1.5 text-[13px] text-coral-700">有 {outsideCount} 天不在旅程期間，成員在日期列上看不到。</p>
          )}
        </div>
      )}

      {existing.length > 0 && (
        <SwitchRow
          icon={CalendarRange}
          title={`取代原本排的 ${existing.length} 項`}
          hint="關掉＝保留原本的，新的加在後面"
          checked={replace}
          onChange={setReplace}
        />
      )}

      <Button type="submit" block size="lg" disabled={!parsed.total}>
        <Check size={20} />
        {parsed.total ? `排進 ${parsed.days.length} 天` : "貼上計畫後預覽"}
      </Button>
    </form>
  );
}
