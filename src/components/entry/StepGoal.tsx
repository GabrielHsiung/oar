"use client";

import {
  BookOpen,
  CalendarCheck,
  CalendarDays,
  CircleCheck,
  CircleOff,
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
  UserCog,
  UserPlus,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { Card, IconTile, Pill, SectionTitle } from "@/components/ui/App";
import { cn } from "@/lib/cn";
import { formatAmount, formatMinutes } from "@/lib/format";
import type { GoalMode, GoalType } from "@/lib/types";
import {
  DEFAULT_SCHEDULE,
  SchedulePicker,
  ScheduleSummaryLine,
  SwitchRow,
  scheduleSummary,
} from "@/components/tasks/SchedulePicker";
import {
  EXTRA_TYPES,
  GOAL_DEFAULTS,
  GOAL_MODES,
  GOAL_TYPES,
  MAX_EXTRAS,
  allowsChecklist,
  emptyExtra,
  extraKind,
  extraSummary,
  goalTargetValue,
  mainCanCheck,
  mainIsCheck,
  type ExtraKind,
  type ExtraTaskDraft,
} from "./room-draft";
import type { StepProps } from "./StepBasics";
import { GOAL_MODE_ICONS } from "./goal-mode-icons";
import { BigPills, CardHead, ChoiceCard, ErrorText, IconInput, IconOption } from "./ui";


const GOAL_ICONS: Record<GoalType, LucideIcon> = {
  time: Timer,
  count: Repeat,
  quantity: Package,
  pages: BookOpen,
  distance: Route,
  checklist: ListTodo,
};

const EXTRA_ICONS: Record<ExtraKind, LucideIcon> = {
  time: Timer,
  quantity: Hash,
  check: CircleCheck,
  checklist: ListTodo,
  free: PenLine,
};

const MAX_MILESTONES = 20;

export function StepGoal({ draft, set, errors }: StepProps) {
  const mode = draft.goalMode;
  const isChecklist = draft.goalType === "checklist";
  const isTime = draft.goalType === "time";
  const defaults = GOAL_DEFAULTS[draft.goalType];
  const unit = isTime ? "分鐘" : draft.goalUnit;
  const hasTarget = mode === "total" || mode === "per_member";
  const types = GOAL_TYPES.filter((g) => g.value !== "checklist" || allowsChecklist(mode));

  const typePatch = (t: GoalType) => {
    const d = GOAL_DEFAULTS[t];
    return { goalType: t, goalUnit: d.unit, mainTitle: d.mainTitle, mainTarget: d.mainTarget, goalTarget: "" };
  };

  const changeType = (t: GoalType) => {
    if (t === draft.goalType) return;
    set(typePatch(t));
  };

  const changeMode = (m: GoalMode) => {
    if (m === mode) return;
    // 里程碑只適合「大家一起累積」，其他模式改回時間型
    if (isChecklist && !allowsChecklist(m)) set({ goalMode: m, ...typePatch("time") });
    else set({ goalMode: m, goalTarget: "" });
  };

  const setMilestone = (i: number, v: string) => set({ milestones: draft.milestones.map((m, j) => (j === i ? v : m)) });

  const setExtra = (key: string, patch: Partial<ExtraTaskDraft>) =>
    set({ extras: draft.extras.map((x) => (x.key === key ? { ...x, ...patch } : x)) });

  const changeExtraType = (x: ExtraTaskDraft, t: ExtraKind) => {
    const fresh = emptyExtra(t);
    setExtra(x.key, { ...fresh, key: x.key, title: x.title, schedule: x.schedule });
  };
  const mainCheck = mainIsCheck(draft);
  const mainSchedule = draft.mainSchedule ?? DEFAULT_SCHEDULE;

  const converted = hasTarget && isTime && draft.timeInput === "hour" && Number(draft.goalTarget) > 0 ? goalTargetValue(draft) : null;
  const perMember = mode === "per_member" && Number(draft.goalTarget) > 0 ? goalTargetValue(draft) : 0;
  const unitLabel = isTime ? "分鐘" : draft.goalUnit || "單位";

  return (
    <>
      {/* 目標模式 */}
      <SectionTitle>
        <span className="inline-flex items-center gap-1.5">
          <Sailboat size={18} className="text-sea-500" aria-hidden />
          目標怎麼算？
        </span>
      </SectionTitle>
      <div role="radiogroup" aria-label="目標模式" className="grid grid-cols-2 gap-2.5">
        {GOAL_MODES.map((m) => (
          <ChoiceCard
            key={m.value}
            icon={GOAL_MODE_ICONS[m.value].icon}
            tone={GOAL_MODE_ICONS[m.value].tone}
            label={m.label}
            hint={m.hint}
            selected={mode === m.value}
            onSelect={() => changeMode(m.value)}
          />
        ))}
      </div>
      <ErrorText>{errors.goalMode}</ErrorText>

      {/* 主要計量方式 */}
      <SectionTitle>
        <span className="inline-flex items-center gap-1.5">
          <Ruler size={18} className="text-sea-500" aria-hidden />
          用什麼計量？
        </span>
      </SectionTitle>
      <div role="radiogroup" aria-label="主要計量方式" className="grid grid-cols-3 gap-2.5">
        {types.map((g) => (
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
      <ErrorText>{errors.goalType}</ErrorText>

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
            {hasTarget ? (
                <>
                <CardHead
                  icon={mode === "per_member" ? UserPlus : Target}
                  tone={mode === "per_member" ? "leaf" : "sea"}
                  title={mode === "per_member" ? "每人目標" : "共同目標"}
                  hint={mode === "per_member" ? "每個人在旅程中要完成的總量" : "全體加起來的總量"}
                  htmlFor="goal-target"
                />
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
                {mode === "per_member" && perMember > 0 && (
                  <div className="mt-3 flex items-center gap-3 rounded-2xl bg-leaf-50 p-3">
                    <IconTile icon={Users} tone="leaf" size="sm" />
                    <p className="tabular text-[13px] leading-snug text-ink-700">
                      目前 1 人 → 總共 <b className="text-ink-900">{formatAmount(perMember, unitLabel)}</b>
                      <br />
                      有人加入會自動增加
                    </p>
                  </div>
                )}
                </>
            ) : (
              <ModeNote mode={mode} />
            )}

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
          <CardHead icon={GOAL_ICONS[draft.goalType]} tone="leaf" title="主任務" trailing={mode !== "none" ? <Pill icon={Sailboat} tone="leaf">推船</Pill> : undefined} />
          <IconInput
            aria-label="主任務名稱"
            value={draft.mainTitle}
            maxLength={20}
            invalid={Boolean(errors.mainTitle)}
            onChange={(e) => set({ mainTitle: e.target.value })}
          />
          <ErrorText>{errors.mainTitle}</ErrorText>
          {mainCanCheck(draft) && (
            <div className="mt-3">
              <SwitchRow
                onCard
                icon={CircleCheck}
                title="打勾型"
                hint="做了就打勾，不用算數量（每次 1 次）"
                checked={draft.mainSimpleCheck}
                onChange={(v) => set({ mainSimpleCheck: v, ...(v ? { mainTarget: "1" } : {}) })}
              />
            </div>
          )}
          {!isChecklist && !mainCheck && (
            <div className="mt-3 flex items-center gap-2">
              <Target size={18} className="shrink-0 text-ink-500" aria-hidden />
              <label htmlFor="main-target" className="text-[14px] font-semibold text-ink-700">
                {mode === "individual" ? "預設每日" : "每人每日"}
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
          {mode === "individual" && !isChecklist && !mainCheck && (
            <p className="mt-2 flex items-center gap-1.5 text-[13px] text-ink-500">
              <UserCog size={15} aria-hidden />
              每個人可以改成自己的量
            </p>
          )}
          {!isChecklist && (
            <>
              <ScheduleHead />
              <SchedulePicker onCard idPrefix="main" value={mainSchedule} onChange={(v) => set({ mainSchedule: v })} />
              <ErrorText>{errors.mainSchedule}</ErrorText>
              <div className="mt-3">
                <ScheduleSummaryLine
                  text={scheduleSummary(mainSchedule, mainCheck ? "做了就打勾" : `每次 ${formatAmount(Number(draft.mainTarget) || 0, unit || "")}`)}
                />
              </div>
            </>
          )}
        </Card>

        {draft.extras.map((x, i) => (
          <Card key={x.key}>
            <CardHead
              icon={EXTRA_ICONS[extraKind(x)]}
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
            <div role="radiogroup" aria-label="紀錄方式" className="grid grid-cols-5 gap-1.5">
              {EXTRA_TYPES.map((t) => (
                <IconOption
                  key={t.value}
                  icon={EXTRA_ICONS[t.value]}
                  label={t.label}
                  tone="sand"
                  selected={extraKind(x) === t.value}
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
            {(x.trackingType === "time" || x.trackingType === "quantity") && !x.simpleCheck && (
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
            {x.trackingType === "checklist" && (
              <div className="mt-3">
                <SwitchRow
                  onCard
                  icon={CalendarCheck}
                  title="每天重新打勾（每日清單）"
                  hint="勾完所有小項目＝今天完成，不用另外計時"
                  checked={!!x.daily}
                  onChange={(v) => setExtra(x.key, { daily: v, items: x.items ?? ["", ""] })}
                />
                {x.daily && (
                  <ul className="mt-2 space-y-2">
                    {(x.items ?? []).map((it, j) => (
                      <li key={j} className="flex items-center gap-2">
                        <span className="h-5 w-5 shrink-0 rounded-full ring-2 ring-ink-300 ring-inset" aria-hidden />
                        <div className="min-w-0 flex-1">
                          <IconInput
                            aria-label={`小項目 ${j + 1}`}
                            maxLength={40}
                            value={it}
                            placeholder={j === 0 ? "例如：背 30 個單字" : "下一個小項目"}
                            onChange={(e) => setExtra(x.key, { items: (x.items ?? []).map((v, k) => (k === j ? e.target.value : v)) })}
                          />
                        </div>
                        <button
                          type="button"
                          aria-label={`刪除小項目 ${j + 1}`}
                          disabled={(x.items ?? []).length <= 1}
                          onClick={() => setExtra(x.key, { items: (x.items ?? []).filter((_, k) => k !== j) })}
                          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-ink-500 transition-transform active:scale-95 disabled:opacity-30"
                        >
                          <X size={20} aria-hidden />
                        </button>
                      </li>
                    ))}
                    {(x.items ?? []).length < 10 && (
                      <li>
                        <AddButton onClick={() => setExtra(x.key, { items: [...(x.items ?? []), ""] })}>新增小項目</AddButton>
                      </li>
                    )}
                  </ul>
                )}
                <ErrorText>{errors[`extra-${x.key}-items`]}</ErrorText>
              </div>
            )}
            {(x.trackingType !== "checklist" || x.daily) && (
              <>
                <ScheduleHead />
                <SchedulePicker
                  onCard
                  idPrefix={`extra-${x.key}`}
                  value={x.schedule ?? DEFAULT_SCHEDULE}
                  onChange={(v) => setExtra(x.key, { schedule: v })}
                />
                <ErrorText>{errors[`extra-${x.key}-schedule`]}</ErrorText>
              </>
            )}
            <div className="mt-3">
              <ScheduleSummaryLine text={extraSummary(x)} />
            </div>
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

/** 「什麼時候做」小標題 */
function ScheduleHead() {
  return (
    <p className="mt-4 mb-2 flex items-center gap-1.5 border-t border-line pt-4 text-[13px] font-semibold text-ink-700">
      <CalendarDays size={15} aria-hidden />
      什麼時候做
    </p>
  );
}

/** individual／none 沒有共同總量：顯示一句說明 */
function ModeNote({ mode }: { mode: GoalMode }) {
  const individual = mode === "individual";
  return (
    <div className="flex items-center gap-3">
      <IconTile icon={individual ? UserCog : CircleOff} tone={individual ? "sun" : "sand"} size="md" />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold text-ink-900">{individual ? "不用設總量" : "不需要總量"}</p>
        <p className="text-[13px] leading-snug text-ink-500">
          {individual ? "每個人進房後可以改成自己的每日目標" : "不顯示共同的船，只看每個人自己的進度"}
        </p>
      </div>
    </div>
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
