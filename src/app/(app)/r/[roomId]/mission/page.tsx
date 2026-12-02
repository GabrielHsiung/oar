"use client";

import { Anchor, CalendarDays, Check, Pencil, Ruler, Sailboat, ShieldCheck } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EndJourneySheet } from "@/components/home/EndJourneySheet";
import { GOAL_TYPE_LABEL, MISSION_FIELDS, toLines } from "@/components/home/labels";
import { MissionEditSheet } from "@/components/home/MissionEditSheet";
import { MissionRevisions } from "@/components/home/MissionRevisions";
import { AppBar, Card, CircleButton, IconTile, ListRow, SectionTitle } from "@/components/ui/App";
import { Avatar } from "@/components/ui/Avatar";
import { Page, PrototypeBadge } from "@/components/ui/Layout";
import { formatDateShort, journeyLength } from "@/lib/dates";
import { formatAmount } from "@/lib/format";
import { getRoom, getRoomMembers, isAdmin } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { MissionField, Room } from "@/lib/types";

function FieldBody({ room, field }: { room: Room; field: MissionField }) {
  const text = room[field];
  if (!text.trim()) return <p className="text-[15px] text-ink-300">還沒有寫下</p>;
  if (field === "expectedOutcome") {
    return (
      <ul className="space-y-2">
        {toLines(text).map((line, i) => (
          <li key={i} className="flex items-start gap-2.5 text-[15px] leading-snug text-ink-900">
            <span className="mt-px inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-leaf-100 text-leaf-600" aria-hidden>
              <Check size={13} strokeWidth={3} />
            </span>
            {line}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <p
      className={
        field === "mission"
          ? "text-[18px] font-bold leading-snug whitespace-pre-line text-ink-900"
          : "text-[15px] leading-relaxed whitespace-pre-line text-ink-900"
      }
    >
      {text}
    </p>
  );
}

function goalText(room: Room): string {
  if (room.goalType === "checklist") return `${room.goalTarget} ${room.goalUnit}`;
  return formatAmount(room.goalTarget, room.goalUnit);
}

/** 共同使命頁（C-3、Design v2）：四張卡片＋設定、夥伴、修改紀錄 */
export default function MissionPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const { state } = usePrototype();
  const [editing, setEditing] = useState(false);
  const [ending, setEnding] = useState(false);
  const room = getRoom(state, roomId);
  if (!room) return null;

  const admin = isAdmin(state, roomId);
  const active = room.status === "active";
  const canManage = admin && active;
  const members = getRoomMembers(state, roomId);

  return (
    <Page>
      <AppBar
        backHref={`/r/${roomId}`}
        title="共同使命"
        subtitle={
          <span className="inline-flex items-center gap-1.5">
            {room.name}
            <PrototypeBadge />
          </span>
        }
        actions={canManage ? <CircleButton icon={Pencil} label="編輯共同使命" tone="sea" onClick={() => setEditing(true)} /> : undefined}
      />

      <div className="space-y-3">
        {MISSION_FIELDS.map(({ field, short, Icon, tone }) => (
          <Card as="section" key={field}>
            <div className="mb-3 flex items-center gap-2.5">
              <IconTile icon={Icon} tone={tone} size="sm" />
              <h2 className="text-[13px] font-semibold text-ink-500">{short}</h2>
            </div>
            <FieldBody room={room} field={field} />
          </Card>
        ))}
      </div>

      <SectionTitle>旅程設定</SectionTitle>
      <Card className="py-1.5">
        <div className="divide-y divide-line">
          <ListRow
            icon={CalendarDays}
            title={`${formatDateShort(room.startDate)} – ${formatDateShort(room.endDate)}`}
            trailing={<span className="tabular text-[14px] text-ink-500">{journeyLength(room.startDate, room.endDate)} 天</span>}
          />
          <ListRow icon={Ruler} tone="sand" title={GOAL_TYPE_LABEL[room.goalType]} trailing={<span className="text-[14px] text-ink-500">計量</span>} />
          <ListRow icon={Sailboat} tone="leaf" title={goalText(room)} trailing={<span className="text-[14px] text-ink-500">共同目標</span>} />
        </div>
      </Card>

      <SectionTitle>夥伴 · {members.length}</SectionTitle>
      <ul className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {members.map((m) => (
          <li key={m.id} className="flex w-16 shrink-0 flex-col items-center">
            <span className="relative">
              <Avatar name={m.profile.displayName} tone={m.profile.avatarTone} size="lg" />
              {m.role === "admin" && (
                <span
                  className="absolute -right-0.5 -bottom-0.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-sea-500 text-white ring-[3px] ring-white"
                  title="管理員"
                >
                  <ShieldCheck size={12} strokeWidth={2.6} aria-label="管理員" />
                </span>
              )}
            </span>
            <span className="mt-1.5 w-full truncate text-center text-[13px] font-semibold text-ink-900">
              {m.userId === state.currentUserId ? "我" : m.profile.displayName}
            </span>
          </li>
        ))}
      </ul>

      <SectionTitle>修改紀錄</SectionTitle>
      <MissionRevisions roomId={roomId} />

      {canManage && (
        <>
          <button
            type="button"
            onClick={() => setEnding(true)}
            className="mt-8 flex h-14 w-full items-center justify-center gap-2 rounded-3xl bg-white text-[16px] font-semibold text-coral-700 shadow-[var(--shadow-card)] transition-transform active:scale-[0.98]"
          >
            <Anchor size={20} aria-hidden />
            結束旅程
          </button>
          <MissionEditSheet room={room} open={editing} onClose={() => setEditing(false)} />
          <EndJourneySheet room={room} open={ending} onClose={() => setEnding(false)} />
        </>
      )}
    </Page>
  );
}
