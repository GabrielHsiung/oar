"use client";

import { Plus, X } from "lucide-react";
import { Button, IconButton } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Divider, Panel, Section, Tag } from "@/components/ui/Layout";
import { Segmented } from "@/components/ui/Segmented";
import { formatMinutes } from "@/lib/format";
import type { GoalType } from "@/lib/types";
import { ChoiceChips } from "./ChoiceChips";
import {
  EXTRA_TYPES,
  GOAL_DEFAULTS,
  GOAL_TYPES,
  MAX_EXTRAS,
  emptyExtra,
  goalTargetValue,
  type ExtraTaskDraft,
  type ExtraType,
} from "./room-draft";
import type { StepProps } from "./StepBasics";

const MAX_MILESTONES = 20;

export function StepGoal({ draft, set, errors }: StepProps) {
  const isChecklist = draft.goalType === "checklist";
  const isTime = draft.goalType === "time";
  const defaults = GOAL_DEFAULTS[draft.goalType];
  const unit = isTime ? "分鐘" : draft.goalUnit;

  const changeType = (t: GoalType) => {
    if (t === draft.goalType) return;
    const d = GOAL_DEFAULTS[t];
    set({ goalType: t, goalUnit: d.unit, mainTitle: d.mainTitle, mainTarget: d.mainTarget, goalTarget: "" });
  };

  const setMilestone = (i: number, v: string) => set({ milestones: draft.milestones.map((m, j) => (j === i ? v : m)) });

  const setExtra = (key: string, patch: Partial<ExtraTaskDraft>) =>
    set({ extras: draft.extras.map((x) => (x.key === key ? { ...x, ...patch } : x)) });

  const changeExtraType = (x: ExtraTaskDraft, t: ExtraType) => {
    const fresh = emptyExtra(t);
    setExtra(x.key, { trackingType: t, target: fresh.target, unit: fresh.unit });
  };

  const converted = isTime && draft.timeInput === "hour" && Number(draft.goalTarget) > 0 ? goalTargetValue(draft) : null;

  return (
    <>
      {/* 主要計量方式 */}
      <Section className="pt-2">
        <p className="mb-1 text-sm font-medium text-ink-900">船隻進度用什麼來計算？</p>
        <p className="mb-3 text-[13px] leading-relaxed text-ink-500">第一版一個房間只用一種單位計算船隻進度，大家的紀錄才能公平加總。</p>
        <ChoiceChips<GoalType>
          label="主要計量方式"
          value={draft.goalType}
          onChange={changeType}
          options={GOAL_TYPES.map((g) => ({ value: g.value, label: g.label }))}
        />
        <p className="mt-2 text-[13px] text-ink-500">{GOAL_TYPES.find((g) => g.value === draft.goalType)?.hint}</p>
      </Section>

      {/* 共同目標 */}
      <Section className="space-y-5">
        {isChecklist ? (
          <div className="space-y-2">
            <p className="text-sm font-medium text-ink-900">共同里程碑</p>
            <p className="text-[13px] leading-relaxed text-ink-500">依順序寫下要一起完成的階段，每完成一項，船就往前一段。</p>
            <ol className="space-y-2">
              {draft.milestones.map((m, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="tabular w-5 shrink-0 text-right text-[13px] text-ink-500">{i + 1}</span>
                  <Input
                    aria-label={`里程碑 ${i + 1}`}
                    value={m}
                    placeholder={i === 0 ? "例如：完成設計稿" : "下一個里程碑"}
                    onChange={(e) => setMilestone(i, e.target.value)}
                  />
                  <IconButton
                    label={`刪除里程碑 ${i + 1}`}
                    disabled={draft.milestones.length <= 1}
                    className="shrink-0 disabled:opacity-30"
                    onClick={() => set({ milestones: draft.milestones.filter((_, j) => j !== i) })}
                  >
                    <X size={18} />
                  </IconButton>
                </li>
              ))}
            </ol>
            {draft.milestones.length < MAX_MILESTONES && (
              <Button variant="ghost" size="sm" onClick={() => set({ milestones: [...draft.milestones, ""] })}>
                <Plus size={18} aria-hidden />
                新增里程碑
              </Button>
            )}
            {errors.milestones && <p className="text-[13px] text-coral-400">{errors.milestones}</p>}
          </div>
        ) : (
          <>
            {isTime ? (
              <div className="space-y-1.5">
                <p className="text-sm font-medium text-ink-900">單位</p>
                <p className="text-[15px] text-ink-700">分鐘（計時與手動補登都會換算成分鐘）</p>
              </div>
            ) : (
              <Field label="單位" htmlFor="goal-unit" error={errors.goalUnit}>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    id="goal-unit"
                    className="w-28"
                    maxLength={6}
                    value={draft.goalUnit}
                    onChange={(e) => set({ goalUnit: e.target.value })}
                  />
                  {defaults.unitOptions?.map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => set({ goalUnit: u })}
                      className="h-9 rounded-full bg-sand-100 px-3 text-sm text-ink-700 hover:bg-sand-200"
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </Field>
            )}

            <Field
              label="共同目標總量"
              htmlFor="goal-target"
              hint="全體成員加起來要一起完成的量。"
              error={errors.goalTarget}
            >
              <div className="flex items-center gap-2">
                <Input
                  id="goal-target"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  className="w-32"
                  placeholder={isTime ? "例如 50" : "例如 100"}
                  value={draft.goalTarget}
                  onChange={(e) => set({ goalTarget: e.target.value })}
                />
                {isTime ? (
                  <Segmented<"hour" | "minute">
                    label="時間單位"
                    className="w-36"
                    value={draft.timeInput}
                    onChange={(v) => set({ timeInput: v })}
                    options={[
                      { value: "hour", label: "小時" },
                      { value: "minute", label: "分鐘" },
                    ]}
                  />
                ) : (
                  <span className="text-[15px] text-ink-700">{draft.goalUnit || "單位"}</span>
                )}
              </div>
              {converted !== null && (
                <p className="tabular text-[13px] text-ink-500">
                  = {converted.toLocaleString("zh-TW")} 分鐘（{formatMinutes(converted)}）
                </p>
              )}
            </Field>
          </>
        )}
      </Section>

      <Divider />

      {/* 每日任務 */}
      <Section title="每日任務" className="space-y-3">
        <Panel className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-ink-900">主任務</p>
            <Tag tone="leaf">計入共同進度</Tag>
          </div>
          <Field label="任務名稱" htmlFor="main-title" error={errors.mainTitle}>
            <Input id="main-title" value={draft.mainTitle} maxLength={20} onChange={(e) => set({ mainTitle: e.target.value })} />
          </Field>
          {isChecklist ? (
            <p className="text-[13px] leading-relaxed text-ink-500">使用上面的里程碑清單，成員勾選完成後，船就會前進。</p>
          ) : (
            <Field label="每人每日目標" htmlFor="main-target" hint="每個人之後可以調整自己的目標。" error={errors.mainTarget}>
              <div className="flex items-center gap-2">
                <Input
                  id="main-target"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  className="w-28"
                  value={draft.mainTarget}
                  onChange={(e) => set({ mainTarget: e.target.value })}
                />
                <span className="text-[15px] text-ink-700">{unit || "單位"}</span>
              </div>
            </Field>
          )}
        </Panel>

        {draft.extras.map((x, i) => (
          <Panel key={x.key} tone="sand" className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-ink-900">額外任務 {i + 1}</p>
              <IconButton
                label={`刪除額外任務 ${i + 1}`}
                className="-my-2 -mr-2"
                onClick={() => set({ extras: draft.extras.filter((e) => e.key !== x.key) })}
              >
                <X size={18} />
              </IconButton>
            </div>
            <Segmented<ExtraType>
              label="紀錄方式"
              value={x.trackingType}
              onChange={(t) => changeExtraType(x, t)}
              options={EXTRA_TYPES}
            />
            <Field label="任務名稱" htmlFor={`extra-${x.key}-title`} error={errors[`extra-${x.key}-title`]}>
              <Input
                id={`extra-${x.key}-title`}
                maxLength={20}
                value={x.title}
                placeholder={x.trackingType === "free" ? "例如：今天的領受" : x.trackingType === "checklist" ? "例如：我的待辦" : "例如：伸展"}
                onChange={(e) => setExtra(x.key, { title: e.target.value })}
              />
            </Field>
            {(x.trackingType === "time" || x.trackingType === "quantity") && (
              <Field
                label="每日目標"
                htmlFor={`extra-${x.key}-target`}
                error={errors[`extra-${x.key}-target`] ?? errors[`extra-${x.key}-unit`]}
              >
                <div className="flex items-center gap-2">
                  <Input
                    id={`extra-${x.key}-target`}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    className="w-24"
                    value={x.target}
                    onChange={(e) => setExtra(x.key, { target: e.target.value })}
                  />
                  {x.trackingType === "time" ? (
                    <span className="text-[15px] text-ink-700">分鐘</span>
                  ) : (
                    <Input
                      aria-label="單位"
                      className="w-20"
                      maxLength={6}
                      placeholder="單位"
                      value={x.unit}
                      onChange={(e) => setExtra(x.key, { unit: e.target.value })}
                    />
                  )}
                </div>
              </Field>
            )}
            {x.trackingType === "checklist" && <p className="text-[13px] text-ink-500">每個人可以在任務頁加入自己的項目。</p>}
            {x.trackingType === "free" && <p className="text-[13px] text-ink-500">寫一句今天完成的事，沒有數字目標。</p>}
          </Panel>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <p className="text-[13px] text-ink-500">額外任務最多 {MAX_EXTRAS} 個，不計入船隻進度。</p>
          <Button
            variant="secondary"
            size="sm"
            disabled={draft.extras.length >= MAX_EXTRAS}
            onClick={() => set({ extras: [...draft.extras, emptyExtra("free")] })}
          >
            <Plus size={18} aria-hidden />
            新增額外任務
          </Button>
        </div>
      </Section>
    </>
  );
}
