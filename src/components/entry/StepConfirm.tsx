"use client";

import { CalendarDays, Compass, Gift, Hash, ListTodo, PenLine, Pencil, Sailboat, Sprout, Target, Timer, Users, type LucideIcon } from "lucide-react";
import { RoomCover } from "@/components/room/RoomCover";
import { Card, CircleButton, IconTile, ListRow, Pill, SectionTitle, StatTile, type Tone } from "@/components/ui/App";
import { formatDateLong } from "@/lib/dates";
import { formatAmount } from "@/lib/format";
import type { TrackingType } from "@/lib/types";
import { EXTRA_TYPES, draftDays, draftEndDate, goalTargetValue, goalUnitOf, cleanMilestones, type RoomDraft } from "./room-draft";

const EXTRA_ICONS: Record<TrackingType, LucideIcon> = { time: Timer, quantity: Hash, checklist: ListTodo, free: PenLine };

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

  return (
    <>
      <Card className="flex items-center gap-3.5">
        <RoomCover cover={draft.cover} size="lg" />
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
      <div className="grid grid-cols-3 gap-3">
        <StatTile icon={CalendarDays} tone="sea" value={draftDays(draft)} label="天" />
        <StatTile
          icon={checklist ? ListTodo : Target}
          tone="leaf"
          value={checklist ? milestones.length : goalTargetValue(draft).toLocaleString("zh-TW")}
          label={checklist ? "里程碑" : unit}
        />
        <StatTile icon={Users} tone="sun" value={draft.memberLimit} label="人上限" />
      </div>
      {end && (
        <p className="tabular mt-2.5 flex items-center gap-1.5 px-1 text-[13px] text-ink-500">
          <CalendarDays size={15} aria-hidden />
          {formatDateLong(draft.startDate)} – {formatDateLong(end)}
        </p>
      )}

      <SectionTitle action={<EditButton label="每日任務" onClick={() => onEdit(3)} />}>每日任務</SectionTitle>
      <Card className="divide-y divide-line py-1">
        <ListRow
          icon={Sailboat}
          tone="leaf"
          title={draft.mainTitle}
          subtitle={checklist ? `${milestones.length} 個里程碑` : `每日 ${formatAmount(Number(draft.mainTarget), unit)}`}
          trailing={<Pill tone="leaf">推船</Pill>}
        />
        {draft.extras.map((x) => (
          <ListRow
            key={x.key}
            icon={EXTRA_ICONS[x.trackingType]}
            tone="sand"
            title={x.title}
            subtitle={
              x.trackingType === "time"
                ? `每日 ${formatAmount(Number(x.target), "分鐘")}`
                : x.trackingType === "quantity"
                  ? `每日 ${formatAmount(Number(x.target), x.unit)}`
                  : EXTRA_TYPES.find((t) => t.value === x.trackingType)?.label
            }
          />
        ))}
      </Card>
    </>
  );
}
