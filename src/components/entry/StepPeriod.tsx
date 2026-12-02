"use client";

import { Anchor, CalendarCheck, CalendarDays, CalendarRange, Flag, Infinity as InfinityIcon, Play, X } from "lucide-react";
import { Card, IconTile } from "@/components/ui/App";
import { addDays, diffDays, formatDateLong, formatDateShort } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { DAY_QUICK, MAX_DAYS, draftDays, isDateKey, type EndMode } from "./room-draft";
import type { StepProps } from "./StepBasics";
import { CardHead, ChoiceCard, ErrorText, IconInput } from "./ui";

const END_MODES: { value: EndMode; label: string; icon: typeof Flag }[] = [
  { value: "date", label: "選結束日期", icon: CalendarCheck },
  { value: "open", label: "不設期限", icon: InfinityIcon },
  { value: "goal", label: "達成目標就結束", icon: Flag },
];

/** 第 3 步：開始日＋結束方式（日期／不設期限／達標結束） */
export function StepPeriod({ draft, set, errors }: StepProps) {
  const days = draftDays(draft);
  const hasEnd = draft.endMode !== "open" && isDateKey(draft.endDate);

  const changeStart = (v: string) => {
    // 已經選好結束日期時，保持天數不變，一起平移
    if (isDateKey(v) && isDateKey(draft.startDate) && isDateKey(draft.endDate) && draft.endDate >= draft.startDate) {
      set({ startDate: v, endDate: addDays(v, diffDays(draft.startDate, draft.endDate)) });
    } else set({ startDate: v });
  };

  const quick = (n: number) => {
    if (!isDateKey(draft.startDate)) return;
    set({ endDate: addDays(draft.startDate, n - 1) });
  };

  const showDatePicker = draft.endMode === "date" || draft.endMode === "goal";
  const maxEnd = isDateKey(draft.startDate) ? addDays(draft.startDate, MAX_DAYS - 1) : undefined;

  return (
    <div className="space-y-3">
      <Card>
        <CardHead icon={Play} title="開始日期" htmlFor="start-date" />
        <IconInput
          id="start-date"
          type="date"
          icon={CalendarDays}
          value={draft.startDate}
          invalid={Boolean(errors.startDate)}
          onChange={(e) => changeStart(e.target.value)}
        />
        <ErrorText>{errors.startDate}</ErrorText>
      </Card>

      <div role="radiogroup" aria-label="結束方式" className="grid grid-cols-3 gap-2.5">
        {END_MODES.map((m) => (
          <ChoiceCard
            key={m.value}
            icon={m.icon}
            label={m.label}
            tone={m.value === "goal" ? "leaf" : m.value === "open" ? "sun" : "sea"}
            selected={draft.endMode === m.value}
            onSelect={() => set({ endMode: m.value })}
          />
        ))}
      </div>

      {showDatePicker && (
        <Card>
          <CardHead
            icon={Anchor}
            tone="leaf"
            title={draft.endMode === "goal" ? "最晚結束日期" : "結束日期"}
            hint={draft.endMode === "goal" ? "選填：到這天還沒達標也會結束" : undefined}
            htmlFor="end-date"
            trailing={
              draft.endMode === "goal" && draft.endDate ? (
                <button
                  type="button"
                  aria-label="清除結束日期"
                  title="清除"
                  onClick={() => set({ endDate: "" })}
                  className="-my-2 -mr-2 inline-flex h-12 w-12 items-center justify-center rounded-full text-ink-500 transition-transform active:scale-95"
                >
                  <X size={20} aria-hidden />
                </button>
              ) : undefined
            }
          />
          <IconInput
            id="end-date"
            type="date"
            icon={CalendarCheck}
            min={isDateKey(draft.startDate) ? draft.startDate : undefined}
            max={maxEnd}
            value={draft.endDate}
            invalid={Boolean(errors.endDate)}
            onChange={(e) => set({ endDate: e.target.value })}
          />
          <div role="group" aria-label="快速選天數" className="mt-3 grid grid-cols-4 gap-2">
            {DAY_QUICK.map((n) => {
              const active = hasEnd && days === n;
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={active}
                  onClick={() => quick(n)}
                  className={cn(
                    "tabular h-12 rounded-full text-[15px] font-semibold transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-sea-500",
                    active ? "bg-sea-500 text-white shadow-[var(--shadow-card)]" : "bg-sand-100 text-ink-700",
                  )}
                >
                  {n} 天
                </button>
              );
            })}
          </div>
          <ErrorText>{errors.endDate}</ErrorText>
        </Card>
      )}

      <Summary draft={draft} days={days} />
    </div>
  );
}

/** 摘要：「共 30 天，12/31 抵達」／「不設期限」／「達成目標就抵達」 */
function Summary({ draft, days }: { draft: StepProps["draft"]; days: number | null }) {
  if (!isDateKey(draft.startDate)) return null;
  const valid = days !== null && days >= 1 && days <= MAX_DAYS;
  const end = valid ? draft.endDate : null;

  let headline: string;
  if (draft.endMode === "open") headline = "不設期限";
  else if (end) headline = `共 ${days} 天，${formatDateShort(end)} 抵達`;
  else if (draft.endMode === "goal") headline = "達成目標就抵達";
  else return null;

  return (
    <Card className="flex items-center gap-3">
      <div className="min-w-0 flex-1 space-y-2.5">
        <p className="flex items-center gap-2.5 text-[15px] text-ink-900">
          <IconTile icon={Play} tone="sea" size="sm" />
          {formatDateLong(draft.startDate)}
        </p>
        <p className="flex items-center gap-2.5 text-[15px] text-ink-900">
          <IconTile icon={draft.endMode === "open" ? InfinityIcon : draft.endMode === "goal" && !end ? Flag : Anchor} tone="leaf" size="sm" />
          {end ? formatDateLong(end) : draft.endMode === "open" ? "一直走下去" : "達標那天"}
        </p>
        <p className="text-[13px] font-semibold text-sea-700">{headline}</p>
      </div>
      <div className="flex min-w-[4.5rem] flex-col items-center rounded-3xl bg-sea-50 px-4 py-3">
        {end ? (
          <>
            <CalendarRange size={18} className="text-sea-600" aria-hidden />
            <span className="tabular mt-1 text-2xl leading-none font-bold text-sea-700">{days}</span>
            <span className="text-[12px] text-ink-500">天</span>
          </>
        ) : draft.endMode === "open" ? (
          <InfinityIcon size={30} className="text-sea-600" aria-label="不設期限" />
        ) : (
          <Flag size={28} className="text-leaf-600" aria-label="達成目標就結束" />
        )}
      </div>
    </Card>
  );
}
