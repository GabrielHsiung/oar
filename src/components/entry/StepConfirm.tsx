"use client";

import {
  CalendarDays,
  CircleCheck,
  Compass,
  Flag,
  Gift,
  Hash,
  Infinity as InfinityIcon,
  ListTodo,
  PenLine,
  Pencil,
  Sailboat,
  Sprout,
  Target,
  Timer,
  Users,
  type LucideIcon,
} from "lucide-react";
import { CoverArt } from "@/components/art";
import { ThemeArt } from "@/components/themes/ThemeArt";
import { isThemeId } from "@/components/themes/themes";
import { Card, CircleButton, IconTile, ListRow, Pill, SectionTitle, StatTile, type Tone } from "@/components/ui/App";
import { formatDateLong } from "@/lib/dates";
import { formatAmount } from "@/lib/format";
import { DEFAULT_SCHEDULE, scheduleSummary } from "@/components/tasks/SchedulePicker";
import {
  GOAL_MODES,
  extraKind,
  extraSummary,
  mainIsCheck,
  type ExtraKind,
  draftDays,
  draftEndDate,
  goalTargetValue,
  goalUnitOf,
  cleanMilestones,
  needsGoalTarget,
  type RoomDraft,
} from "./room-draft";
import { GOAL_MODE_ICONS } from "./goal-mode-icons";

const EXTRA_ICONS: Record<ExtraKind, LucideIcon> = { time: Timer, quantity: Hash, check: CircleCheck, checklist: ListTodo, free: PenLine };

function EditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <CircleButton icon={Pencil} label={`修改${label}`} onClick={onClick} />;
}

function MissionLine({ icon, tone, title, children }: { icon: LucideIcon; tone: Tone; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 py-3">
      <IconTile icon={icon} tone={tone} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-medium text-ink-500">{title}</p>
        <div className="text-[15px] leading-relaxed text-ink-900">{children}</div>
      </div>
    </div>
  );
}

/** 第 5 步：建立前的摘要（初衷一定要顯示） */
export function StepConfirm({ draft, onEdit }: { draft: RoomDraft; onEdit: (step: number) => void }) {
  const end = draftEndDate(draft);
  const unit = goalUnitOf(draft);
  const outcomes = draft.expectedOutcome
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const milestones = cleanMilestones(draft);
  const checklist = draft.goalType === "checklist";
  const days = draftDays(draft);
  const mode = GOAL_MODES.find((m) => m.value === draft.goalMode)!;
  const modeIcon = GOAL_MODE_ICONS[draft.goalMode];
  const goalOnEnd = draft.endMode === "goal" && draft.goalMode !== "none";
  const showTarget = checklist || needsGoalTarget(draft);

  return (
    <>
      <Card className="flex items-center gap-3.5">
        <span className="h-16 w-20 shrink-0 overflow-hidden rounded-2xl">
          {draft.theme && isThemeId(draft.theme) ? (
            <ThemeArt theme={draft.theme} className="h-full w-full" />
          ) : (
            <CoverArt cover={draft.cover} className="h-full w-full rounded-none" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold text-ink-900">{draft.name}</p>
          {draft.description && <p className="line-clamp-2 text-[13px] text-ink-500">{draft.description}</p>}
        </div>
        <EditButton label="基本資料" onClick={() => onEdit(0)} />
      </Card>

      <SectionTitle action={<EditButton label="共同使命" onClick={() => onEdit(1)} />}>共同使命</SectionTitle>
      <Card className="divide-y divide-line py-1">
        <MissionLine icon={Target} tone="sea" title="一起完成">
          {draft.mission}
        </MissionLine>
        <MissionLine icon={Compass} tone="sun" title="初衷">
          {draft.motivation}
        </MissionLine>
        {draft.hopedChange.trim() && (
          <MissionLine icon={Sprout} tone="leaf" title="改變">
            {draft.hopedChange}
          </MissionLine>
        )}
        {outcomes.length > 0 && (
          <MissionLine icon={Gift} tone="coral" title="成果">
            <ul className="list-disc pl-5">
              {outcomes.map((o, i) => (
                <li key={i}>{o}</li>
              ))}
            </ul>
          </MissionLine>
        )}
      </Card>

      <SectionTitle action={<EditButton label="期間與目標" onClick={() => onEdit(2)} />}>期間與目標</SectionTitle>
      <Card className="flex items-center gap-3">
        <IconTile icon={modeIcon.icon} tone={modeIcon.tone} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-bold text-ink-900">{mode.label}</p>
          <p className="text-[13px] text-ink-500">{mode.hint}</p>
        </div>
      </Card>
      <div className="mt-3 grid grid-cols-3 gap-3">
        {days !== null ? (
          <StatTile icon={CalendarDays} tone="sea" value={days} label="天" />
        ) : (
          <StatTile icon={draft.endMode === "goal" ? Flag : InfinityIcon} tone="sea" value="∞" label={draft.endMode === "goal" ? "達標結束" : "不設期限"} />
        )}
        {showTarget ? (
          <StatTile
            icon={checklist ? ListTodo : Target}
            tone="leaf"
            value={checklist ? milestones.length : goalTargetValue(draft).toLocaleString("zh-TW")}
            label={checklist ? "里程碑" : draft.goalMode === "per_member" ? `${unit}／人` : unit}
          />
        ) : (
          <StatTile icon={Target} tone="leaf" value={Number(draft.mainTarget).toLocaleString("zh-TW")} label={`${unit}／天`} />
        )}
        <StatTile icon={Users} tone="sun" value={draft.memberLimit} label="人上限" />
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-2 px-1">
        <Pill icon={CalendarDays} tone="sea" className="tabular">
          {formatDateLong(draft.startDate)}
          {end ? ` – ${formatDateLong(end)}` : " 出發"}
        </Pill>
        {draft.endMode === "open" && (
          <Pill icon={InfinityIcon} tone="sun">
            不設期限
          </Pill>
        )}
        {goalOnEnd && (
          <Pill icon={Flag} tone="leaf">
            達成目標就結束
          </Pill>
        )}
      </div>

      <SectionTitle action={<EditButton label="每日任務" onClick={() => onEdit(3)} />}>每日任務</SectionTitle>
      <Card className="divide-y divide-line py-1">
        <ListRow
          icon={Sailboat}
          tone="leaf"
          title={draft.mainTitle}
          subtitle={
            checklist
              ? `${milestones.length} 個里程碑`
              : scheduleSummary(draft.mainSchedule ?? DEFAULT_SCHEDULE, mainIsCheck(draft) ? "做了就打勾" : `每次 ${formatAmount(Number(draft.mainTarget), unit)}`)
          }
          trailing={draft.goalMode !== "none" ? <Pill tone="leaf">推船</Pill> : undefined}
        />
        {draft.extras.map((x) => (
          <ListRow
            key={x.key}
            icon={EXTRA_ICONS[extraKind(x)]}
            tone="sand"
            title={x.title}
            subtitle={extraSummary(x)}
          />
        ))}
      </Card>
    </>
  );
}
