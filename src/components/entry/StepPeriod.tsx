"use client";

import { Anchor, CalendarDays, Flag, Hourglass, PenLine } from "lucide-react";
import { Card, IconTile } from "@/components/ui/App";
import { formatDateLong } from "@/lib/dates";
import { DAY_PRESETS, draftDays, draftEndDate, type DayPreset } from "./room-draft";
import type { StepProps } from "./StepBasics";
import { BigPills, CardHead, ErrorText, IconInput } from "./ui";

export function StepPeriod({ draft, set, errors }: StepProps) {
  const end = draftEndDate(draft);
  const days = draftDays(draft);
  return (
    <div className="space-y-3">
      <Card>
        <CardHead icon={Flag} title="出發日" htmlFor="start-date" />
        <IconInput
          id="start-date"
          type="date"
          value={draft.startDate}
          invalid={Boolean(errors.startDate)}
          onChange={(e) => set({ startDate: e.target.value })}
        />
        <ErrorText>{errors.startDate}</ErrorText>
      </Card>

      <Card>
        <CardHead icon={Hourglass} tone="sun" title="天數" />
        <BigPills<DayPreset>
          label="挑戰天數"
          value={draft.dayPreset}
          onChange={(v) => set({ dayPreset: v })}
          options={DAY_PRESETS.map((d) => ({ ...d, icon: d.value === "custom" ? PenLine : undefined }))}
        />
        {draft.dayPreset === "custom" && (
          <div className="mt-3 flex items-center gap-2">
            <input
              aria-label="自訂天數"
              type="number"
              inputMode="numeric"
              min={1}
              max={365}
              className="tabular h-14 w-32 rounded-2xl bg-sand-100 text-center text-lg font-bold text-ink-900 outline-none placeholder:text-ink-300 focus:ring-2 focus:ring-sea-400"
              placeholder="14"
              value={draft.customDays}
              onChange={(e) => set({ customDays: e.target.value })}
            />
            <span className="text-[15px] font-semibold text-ink-700">天</span>
          </div>
        )}
        <ErrorText>{errors.days}</ErrorText>
      </Card>

      {end && days >= 1 && days <= 365 && (
        <Card className="flex items-center gap-3">
          <div className="min-w-0 flex-1 space-y-2.5">
            <p className="flex items-center gap-2.5 text-[15px] text-ink-900">
              <IconTile icon={Flag} tone="sea" size="sm" />
              {formatDateLong(draft.startDate)}
            </p>
            <p className="flex items-center gap-2.5 text-[15px] text-ink-900">
              <IconTile icon={Anchor} tone="leaf" size="sm" />
              {formatDateLong(end)}
            </p>
          </div>
          <div className="flex flex-col items-center rounded-3xl bg-sea-50 px-4 py-3">
            <CalendarDays size={18} className="text-sea-600" aria-hidden />
            <span className="tabular mt-1 text-2xl leading-none font-bold text-sea-700">{days}</span>
            <span className="text-[12px] text-ink-500">天</span>
          </div>
        </Card>
      )}
    </div>
  );
}
