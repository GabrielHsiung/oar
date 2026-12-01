"use client";

import { RoomCover } from "@/components/room/RoomCover";
import { Divider, Panel, Section } from "@/components/ui/Layout";
import { formatDateLong } from "@/lib/dates";
import { formatAmount } from "@/lib/format";
import { EXTRA_TYPES, draftDays, draftEndDate, goalTargetValue, goalUnitOf, cleanMilestones, type RoomDraft } from "./room-draft";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 py-2.5 text-[15px]">
      <dt className="w-20 shrink-0 text-ink-500">{label}</dt>
      <dd className="min-w-0 flex-1 text-ink-900">{children}</dd>
    </div>
  );
}

function EditLink({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="h-9 px-1 text-sm text-sea-600 hover:underline">
      修改
    </button>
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

  return (
    <>
      <div className="flex items-center gap-3 pt-2 pb-2">
        <RoomCover cover={draft.cover} size="lg" />
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold">{draft.name}</p>
          {draft.description && <p className="text-[13px] leading-relaxed text-ink-500">{draft.description}</p>}
        </div>
      </div>

      <Section title="共同使命" action={<EditLink onClick={() => onEdit(1)} />}>
        <Panel tone="sea" className="space-y-3 text-[15px] leading-relaxed">
          <div>
            <p className="text-[13px] text-ink-500">我們想一起完成</p>
            <p>{draft.mission}</p>
          </div>
          <div>
            <p className="text-[13px] text-ink-500">出發初衷</p>
            <p>{draft.motivation}</p>
          </div>
          {draft.hopedChange.trim() && (
            <div>
              <p className="text-[13px] text-ink-500">希望的改變</p>
              <p>{draft.hopedChange}</p>
            </div>
          )}
          {outcomes.length > 0 && (
            <div>
              <p className="text-[13px] text-ink-500">預期成果</p>
              <ul className="list-disc pl-5">
                {outcomes.map((o, i) => (
                  <li key={i}>{o}</li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
      </Section>

      <Section title="期間與目標" action={<EditLink onClick={() => onEdit(2)} />}>
        <dl className="divide-y divide-line">
          <Row label="期間">
            {end ? `${formatDateLong(draft.startDate)} – ${formatDateLong(end)}` : "—"}
            <span className="text-ink-500">（{draftDays(draft)} 天）</span>
          </Row>
          <Row label="共同目標">
            {draft.goalType === "checklist" ? `${milestones.length} 個里程碑` : formatAmount(goalTargetValue(draft), unit)}
          </Row>
          <Row label="人數上限">{draft.memberLimit} 人</Row>
        </dl>
      </Section>

      <Divider />

      <Section title="每日任務" action={<EditLink onClick={() => onEdit(3)} />}>
        <ul className="divide-y divide-line">
          <li className="py-2.5 text-[15px]">
            <span className="font-medium">{draft.mainTitle}</span>
            <span className="text-ink-500">
              {draft.goalType === "checklist"
                ? `・${milestones.length} 個里程碑`
                : `・每日 ${formatAmount(Number(draft.mainTarget), unit)}`}
              ・計入共同進度
            </span>
          </li>
          {draft.extras.map((x) => (
            <li key={x.key} className="py-2.5 text-[15px]">
              <span className="font-medium">{x.title}</span>
              <span className="text-ink-500">
                ・{EXTRA_TYPES.find((t) => t.value === x.trackingType)?.label}
                {x.trackingType === "time" && `・每日 ${formatAmount(Number(x.target), "分鐘")}`}
                {x.trackingType === "quantity" && `・每日 ${formatAmount(Number(x.target), x.unit)}`}
              </span>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
