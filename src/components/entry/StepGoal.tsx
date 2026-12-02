"use client";

import {
  BookOpen,
  Flag,
  Hash,
  Info,
  ListChecks,
  ListTodo,
  Package,
  PenLine,
  Plus,
  Repeat,
  Route,
  Ruler,
  Sailboat,
  Target,
  Timer,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { Card, Pill, SectionTitle } from "@/components/ui/App";
import { cn } from "@/lib/cn";
import { formatMinutes } from "@/lib/format";
import type { GoalType } from "@/lib/types";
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
import { BigPills, CardHead, ErrorText, IconInput, IconOption } from "./ui";

const GOAL_ICONS: Record<GoalType, LucideIcon> = {
  time: Timer,
  count: Repeat,
  quantity: Package,
  pages: BookOpen,
  distance: Route,
  checklist: ListTodo,
};

const EXTRA_ICONS: Record<ExtraType, LucideIcon> = {
  time: Timer,
  quantity: Hash,
  checklist: ListTodo,
  free: PenLine,
};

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
      <SectionTitle>
        <span className="inline-flex items-center gap-1.5">
          <Sailboat size={18} className="text-sea-500" aria-hidden />
          船隻進度怎麼算？
        </span>
      </SectionTitle>
      <div role="radiogroup" aria-label="主要計量方式" className="grid grid-cols-3 gap-2.5">
        {GOAL_TYPES.map((g) => (
          <IconOption
            key={g.value}
            icon={GOAL_ICONS[g.value]}
            label={g.label}
            selected={draft.goalType === g.value}
            onSelect={() => changeType(g.value)}
            tone="sand"
          />
        ))}
      </div>
      <p className="mt-2.5 flex items-center gap-1.5 px-1 text-[13px] text-ink-500">
        <Info size={15} className="shrink-0" aria-hidden />
        {GOAL_TYPES.find((g) => g.value === draft.goalType)?.hint}
      </p>

      {/* 共同目標 */}
      <div className="mt-3 space-y-3">
        {isChecklist ? (
          <Card>
            <CardHead icon={Flag} tone="leaf" title="共同里程碑" hint="依序完成，船就往前一段" />
            <ol className="space-y-2">
              {draft.milestones.map((m, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="tabular inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-leaf-100 text-[13px] font-bold text-leaf-600">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <IconInput
                      aria-label={`里程碑 ${i + 1}`}
                      value={m}
                      placeholder={i === 0 ? "例如：完成設計稿" : "下一個里程碑"}
                      onChange={(e) => setMilestone(i, e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    aria-label={`刪除里程碑 ${i + 1}`}
                    title="刪除"
                    disabled={draft.milestones.length <= 1}
                    onClick={() => set({ milestones: draft.milestones.filter((_, j) => j !== i) })}
                    className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-ink-500 transition-transform active:scale-95 disabled:opacity-30"
                  >
                    <X size={20} aria-hidden />
                  </button>
                </li>
              ))}
            </ol>
            {draft.milestones.length < MAX_MILESTONES && (
              <AddButton onClick={() => set({ milestones: [...draft.milestones, ""] })}>新增里程碑</AddButton>
            )}
            <ErrorText>{errors.milestones}</ErrorText>
          </Card>
        ) : (
          <Card>
            <CardHead icon={Target} title="共同目標" hint="全體加起來的總量" htmlFor="goal-target" />
            <div className="flex items-center gap-2">
              <input
                id="goal-target"
                type="number"
                inputMode="decimal"
                min={0}
                placeholder={isTime ? "50" : "100"}
                value={draft.goalTarget}
                onChange={(e) => set({ goalTarget: e.target.value })}
                aria-invalid={Boolean(errors.goalTarget) || undefined}
                className={cn(numberInput, "w-32 text-lg", errors.goalTarget && "ring-2 ring-coral-400")}
              />
              {isTime ? (
                <BigPills<"hour" | "minute">
                  label="時間單位"
                  value={draft.timeInput}
                  onChange={(v) => set({ timeInput: v })}
                  options={[
                    { value: "hour", label: "小時" },
                    { value: "minute", label: "分鐘" },
                  ]}
                />
              ) : (
                <span className="text-[15px] font-semibold text-ink-700">{draft.goalUnit || "單位"}</span>
              )}
            </div>
            {converted !== null && (
              <p className="tabular mt-2 text-[13px] text-ink-500">
                = {converted.toLocaleString("zh-TW")} 分鐘（{formatMinutes(converted)}）
              </p>
            )}
            <ErrorText>{errors.goalTarget}</ErrorText>

            {!isTime && (
              <div className="mt-4 border-t border-line pt-4">
                <label htmlFor="goal-unit" className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-ink-700">
                  <Ruler size={15} aria-hidden />
                  單位
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="goal-unit"
                    maxLength={6}
                    value={draft.goalUnit}
                    onChange={(e) => set({ goalUnit: e.target.value })}
                    aria-invalid={Boolean(errors.goalUnit) || undefined}
                    className={cn(numberInput, "w-24 text-base", errors.goalUnit && "ring-2 ring-coral-400")}
                  />
                  {defaults.unitOptions?.map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => set({ goalUnit: u })}
                      className={cn(
                        "h-12 rounded-full px-4 text-[15px] font-semibold transition-transform active:scale-95",
                        draft.goalUnit === u ? "bg-sea-500 text-white" : "bg-sand-100 text-ink-700",
                      )}
                    >
                      {u}
                    </button>
                  ))}
                </div>
                <ErrorText>{errors.goalUnit}</ErrorText>
              </div>
            )}
            {isTime && (
              <p className="mt-3 flex items-center gap-1.5 text-[13px] text-ink-500">
                <Timer size={15} aria-hidden />
                紀錄都會換算成分鐘
              </p>
            )}
          </Card>
        )}
      </div>

      {/* 每日任務 */}
      <SectionTitle>
        <span className="inline-flex items-center gap-1.5">
          <ListChecks size={18} className="text-sea-500" aria-hidden />
          每日任務
        </span>
      </SectionTitle>
      <div className="space-y-3">
        <Card>
          <CardHead icon={GOAL_ICONS[draft.goalType]} tone="leaf" title="主任務" trailing={<Pill icon={Sailboat} tone="leaf">推船</Pill>} />
          <IconInput
            aria-label="主任務名稱"
            value={draft.mainTitle}
            maxLength={20}
            invalid={Boolean(errors.mainTitle)}
            onChange={(e) => set({ mainTitle: e.target.value })}
          />
          <ErrorText>{errors.mainTitle}</ErrorText>
          {!isChecklist && (
            <div className="mt-3 flex items-center gap-2">
              <Target size={18} className="shrink-0 text-ink-500" aria-hidden />
              <label htmlFor="main-target" className="text-[14px] font-semibold text-ink-700">
                每人每日
              </label>
              <input
                id="main-target"
                type="number"
                inputMode="decimal"
                min={0}
                value={draft.mainTarget}
                onChange={(e) => set({ mainTarget: e.target.value })}
                aria-invalid={Boolean(errors.mainTarget) || undefined}
                className={cn(numberInput, "ml-auto w-24 text-lg", errors.mainTarget && "ring-2 ring-coral-400")}
              />
              <span className="text-[15px] font-semibold text-ink-700">{unit || "單位"}</span>
            </div>
          )}
          <ErrorText>{errors.mainTarget}</ErrorText>
        </Card>

        {draft.extras.map((x, i) => (
          <Card key={x.key}>
            <CardHead
              icon={EXTRA_ICONS[x.trackingType]}
              tone="sand"
              title={`額外任務 ${i + 1}`}
              trailing={
                <button
                  type="button"
                  aria-label={`刪除額外任務 ${i + 1}`}
                  title="刪除"
                  onClick={() => set({ extras: draft.extras.filter((e) => e.key !== x.key) })}
                  className="-my-2 -mr-2 inline-flex h-12 w-12 items-center justify-center rounded-full text-ink-500 transition-transform active:scale-95"
                >
                  <Trash2 size={19} aria-hidden />
                </button>
              }
            />
            <div role="radiogroup" aria-label="紀錄方式" className="grid grid-cols-4 gap-2">
              {EXTRA_TYPES.map((t) => (
                <IconOption
                  key={t.value}
                  icon={EXTRA_ICONS[t.value]}
                  label={t.label}
                  tone="sand"
                  selected={x.trackingType === t.value}
                  onSelect={() => changeExtraType(x, t.value)}
                  compact
                />
              ))}
            </div>
            <div className="mt-3">
              <IconInput
                id={`extra-${x.key}-title`}
                aria-label="任務名稱"
                maxLength={20}
                value={x.title}
                invalid={Boolean(errors[`extra-${x.key}-title`])}
                placeholder={x.trackingType === "free" ? "例如：今天的領受" : x.trackingType === "checklist" ? "例如：我的待辦" : "例如：伸展"}
                onChange={(e) => setExtra(x.key, { title: e.target.value })}
              />
              <ErrorText>{errors[`extra-${x.key}-title`]}</ErrorText>
            </div>
            {(x.trackingType === "time" || x.trackingType === "quantity") && (
              <div className="mt-3 flex items-center gap-2">
                <Target size={18} className="shrink-0 text-ink-500" aria-hidden />
                <label htmlFor={`extra-${x.key}-target`} className="text-[14px] font-semibold text-ink-700">
                  每日
                </label>
                <input
                  id={`extra-${x.key}-target`}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  value={x.target}
                  onChange={(e) => setExtra(x.key, { target: e.target.value })}
                  className={cn(numberInput, "ml-auto w-24 text-lg", errors[`extra-${x.key}-target`] && "ring-2 ring-coral-400")}
                />
                {x.trackingType === "time" ? (
                  <span className="text-[15px] font-semibold text-ink-700">分鐘</span>
                ) : (
                  <input
                    aria-label="單位"
                    maxLength={6}
                    placeholder="單位"
                    value={x.unit}
                    onChange={(e) => setExtra(x.key, { unit: e.target.value })}
                    className={cn(numberInput, "w-20 text-base", errors[`extra-${x.key}-unit`] && "ring-2 ring-coral-400")}
                  />
                )}
              </div>
            )}
            <ErrorText>{errors[`extra-${x.key}-target`] ?? errors[`extra-${x.key}-unit`]}</ErrorText>
          </Card>
        ))}

        {draft.extras.length < MAX_EXTRAS && (
          <AddButton onClick={() => set({ extras: [...draft.extras, emptyExtra("free")] })} page>
            額外任務（不推船，最多 {MAX_EXTRAS} 個）
          </AddButton>
        )}
      </div>
    </>
  );
}

const numberInput =
  "tabular h-12 rounded-2xl bg-sand-100 px-3 text-center font-bold text-ink-900 outline-none placeholder:text-ink-300 focus:ring-2 focus:ring-sea-400";

/** 虛線的「＋ 新增」大按鈕 */
function AddButton({ children, onClick, page }: { children: React.ReactNode; onClick: () => void; page?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed text-[15px] font-semibold text-sea-600 transition-transform active:scale-[0.98]",
        page ? "border-sea-200 bg-white/60" : "mt-3 border-sea-200",
      )}
    >
      <Plus size={20} aria-hidden />
      {children}
    </button>
  );
}
