"use client";

import { Pencil } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EndJourneySheet } from "@/components/home/EndJourneySheet";
import { GOAL_TYPE_LABEL, MISSION_FIELDS, toLines } from "@/components/home/labels";
import { MissionEditSheet } from "@/components/home/MissionEditSheet";
import { MissionRevisions } from "@/components/home/MissionRevisions";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Divider, Page, PageHeader, PrototypeBadge, Section, Tag } from "@/components/ui/Layout";
import { formatDateLong, journeyLength } from "@/lib/dates";
import { formatAmount } from "@/lib/format";
import { getRoom, getRoomMembers, isAdmin } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { MissionField, Room } from "@/lib/types";

function FieldBody({ room, field }: { room: Room; field: MissionField }) {
  const text = room[field];
  if (!text.trim()) return <p className="text-[15px] text-ink-300">還沒有寫下</p>;
  if (field === "expectedOutcome") {
    return (
      <ul className="space-y-1.5">
        {toLines(text).map((line, i) => (
          <li key={i} className="flex gap-2 text-[15px] leading-relaxed text-ink-900">
            <span className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-leaf-500" aria-hidden />
            {line}
          </li>
        ))}
      </ul>
    );
  }
  if (field === "motivation") {
    return (
      <blockquote className="border-l-2 border-sea-300 pl-3 text-[16px] leading-relaxed whitespace-pre-line text-ink-900">
        {text}
      </blockquote>
    );
  }
  return <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink-900">{text}</p>;
}

function goalText(room: Room): string {
  if (room.goalType === "checklist") return `完成 ${room.goalTarget} ${room.goalUnit}`;
  return `合計 ${formatAmount(room.goalTarget, room.goalUnit)}`;
}

/** 共同使命頁（C-3）：像一份大家一起寫下的約定 */
export default function MissionPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const { state } = usePrototype();
  const [editing, setEditing] = useState(false);
  const [ending, setEnding] = useState(false);
  const room = getRoom(state, roomId);
  if (!room) return null;

  const admin = isAdmin(state, roomId);
  const active = room.status === "active";
  const members = getRoomMembers(state, roomId);

  return (
    <Page>
      <PageHeader title="我們的共同使命" subtitle={room.name} backHref={`/r/${roomId}`} right={<PrototypeBadge />} />

      <article className="rounded-[var(--radius-card)] bg-sea-50 px-5 py-6">
        <p className="text-[13px] text-sea-700">出發前，我們一起寫下了這份約定</p>
        <div className="mt-4 space-y-6">
          {MISSION_FIELDS.map(({ field, label }) => (
            <section key={field}>
              <h2 className="mb-1.5 text-[13px] font-medium text-ink-500">{label}</h2>
              <FieldBody room={room} field={field} />
            </section>
          ))}
        </div>
      </article>

      {admin && active && (
        <div className="mt-3 flex justify-end">
          <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
            <Pencil size={18} />
            編輯
          </Button>
        </div>
      )}

      <Section title="旅程設定">
        <dl className="space-y-2.5 text-[15px]">
          <div className="flex justify-between gap-4">
            <dt className="text-ink-500">期間</dt>
            <dd className="text-right text-ink-900">
              {formatDateLong(room.startDate)} – {formatDateLong(room.endDate)}
              <span className="block text-[13px] text-ink-500">共 {journeyLength(room.startDate, room.endDate)} 天</span>
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-500">計量方式</dt>
            <dd className="text-ink-900">{GOAL_TYPE_LABEL[room.goalType]}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-500">共同目標</dt>
            <dd className="text-ink-900">{goalText(room)}</dd>
          </div>
        </dl>
      </Section>

      <Divider />
      <Section title={`同行的夥伴・${members.length} 人`}>
        <ul className="flex flex-wrap gap-x-4 gap-y-3">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-2">
              <Avatar name={m.profile.displayName} tone={m.profile.avatarTone} size="sm" />
              <span className="text-[15px] text-ink-900">
                {m.profile.displayName}
                {m.userId === state.currentUserId && <span className="text-[13px] text-ink-500">（我）</span>}
              </span>
              {m.role === "admin" && <Tag tone="sea">管理員</Tag>}
            </li>
          ))}
        </ul>
      </Section>

      <Divider />
      <Section title="修改紀錄">
        <MissionRevisions roomId={roomId} />
      </Section>

      {admin && active && (
        <>
          <Divider />
          <Section>
            <p className="mb-3 text-[13px] leading-relaxed text-ink-500">
              目標達成或到了結束日期，管理員可以結束旅程，大家會一起看到這段旅程的成果。
            </p>
            <Button variant="danger" block onClick={() => setEnding(true)}>
              結束旅程
            </Button>
          </Section>
          <MissionEditSheet room={room} open={editing} onClose={() => setEditing(false)} />
          <EndJourneySheet room={room} open={ending} onClose={() => setEnding(false)} />
        </>
      )}
    </Page>
  );
}
