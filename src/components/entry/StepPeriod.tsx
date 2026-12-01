"use client";

import { CalendarCheck } from "lucide-react";
import { Field, Input } from "@/components/ui/Field";
import { Panel, Section } from "@/components/ui/Layout";
import { formatDateLong } from "@/lib/dates";
import { ChoiceChips } from "./ChoiceChips";
import { DAY_PRESETS, draftDays, draftEndDate, type DayPreset } from "./room-draft";
import type { StepProps } from "./StepBasics";

export function StepPeriod({ draft, set, errors }: StepProps) {
  const end = draftEndDate(draft);
  const days = draftDays(draft);
  return (
    <Section className="space-y-6 pt-2">
      <Field label="開始日期" htmlFor="start-date" error={errors.startDate}>
        <Input id="start-date" type="date" value={draft.startDate} onChange={(e) => set({ startDate: e.target.value })} />
      </Field>

      <div className="space-y-2">
        <p className="text-sm font-medium text-ink-900">挑戰天數</p>
        <ChoiceChips<DayPreset>
          label="挑戰天數"
          value={draft.dayPreset}
          onChange={(v) => set({ dayPreset: v })}
          options={DAY_PRESETS}
        />
        {draft.dayPreset === "custom" && (
          <div className="flex items-center gap-2 pt-1">
            <Input
              aria-label="自訂天數"
              type="number"
              inputMode="numeric"
              min={1}
              max={365}
              className="w-28"
              placeholder="例如 14"
              value={draft.customDays}
              onChange={(e) => set({ customDays: e.target.value })}
            />
            <span className="text-[15px] text-ink-700">天</span>
          </div>
        )}
        {errors.days && <p className="text-[13px] text-coral-400">{errors.days}</p>}
      </div>

      {end && days >= 1 && days <= 365 && (
        <Panel tone="sea" className="flex items-start gap-3">
          <CalendarCheck size={20} className="mt-0.5 shrink-0 text-sea-600" aria-hidden />
          <div className="text-[15px]">
            <p>
              {formatDateLong(draft.startDate)} 出發
            </p>
            <p>
              {formatDateLong(end)} 抵達，共 <span className="tabular font-semibold">{days}</span> 天
            </p>
          </div>
        </Panel>
      )}
    </Section>
  );
}
