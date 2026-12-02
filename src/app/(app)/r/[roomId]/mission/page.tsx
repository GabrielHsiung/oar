"use client";

import { Anchor, CalendarDays, Check, Flag, Pencil, Ruler, Sailboat, Settings, ShieldCheck } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EndJourneySheet } from "@/components/home/EndJourneySheet";
import { GOAL_TYPE_LABEL, MISSION_FIELDS, toLines } from "@/components/home/labels";
import { MissionEditSheet } from "@/components/home/MissionEditSheet";
import { MissionRevisions } from "@/components/home/MissionRevisions";
import { NotifyToaster } from "@/components/notify/NotifyToaster";
import { GOAL_MODES } from "@/components/settings/GoalModePicker";
import { AppBar, Card, CircleButton, IconTile, ListRow, SectionTitle } from "@/components/ui/App";
import { Avatar } from "@/components/ui/Avatar";
import { Page, PrototypeBadge } from "@/components/ui/Layout";
import { formatDateShort, journeyDay, journeyLength } from "@/lib/dates";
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

function goalText(room: Room, memberCount: number): string {
  if (room.goalType === "checklist") return `${room.goalTarget} ${room.goalUnit}`;
  if (room.goalMode === "per_member") return `每人 ${formatAmount(room.goalTarget, room.goalUnit)} × ${memberCount} 人`;
  return formatAmount(room.goalTarget, room.goalUnit);
}

/** 期間右側：有期限顯示總天數；不設期限顯示「進行中 · 第 N 天」或實際天數 */
function periodText(room: Room): string {
  if (room.endDate) return `${journeyLength(room.startDate, room.endDate)} 天`;
  if (room.status === "ended") return "不設期限";
  return `進行中 · 第 ${journeyDay(room.startDate, null)} 天`;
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
  const mode = GOAL_MODES.find((m) => m.mode === room.goalMode) ?? GOAL_MODES[0];

  return (
    <Page>
      <NotifyToaster roomId={roomId} />
      <AppBar
        backHref={`/r/${roomId}`}
        title="共同使命"
        subtitle={
          <span className="inline-flex items-center gap-1.5">
            {room.name}
            <PrototypeBadge />
          </span>
        }
        actions={
          <>
            <CircleButton icon={Settings} label="房間設定" href={`/r/${roomId}/settings`} />
            {canManage && <CircleButton icon={Pencil} label="編輯共同使命" tone="sea" onClick={() => setEditing(true)} />}
          </>
        }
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
            title={`${formatDateShort(room.startDate)} – ${room.endDate ? formatDateShort(room.endDate) : "不設期限"}`}
            trailing={<span className="tabular shrink-0 text-[14px] text-ink-500">{periodText(room)}</span>}
          />
          <ListRow icon={mode.Icon} tone={mode.tone} title={mode.label} trailing={<span className="text-[14px] text-ink-500">目標模式</span>} />
          <ListRow icon={Ruler} tone="sand" title={GOAL_TYPE_LABEL[room.goalType]} trailing={<span className="text-[14px] text-ink-500">計量</span>} />
          {room.goalMode !== "none" && room.goalMode !== "individual" && (
            <ListRow icon={Sailboat} tone="leaf" title={goalText(room, members.length)} trailing={<span className="text-[14px] text-ink-500">共同目標</span>} />
          )}
          {room.endsOnGoal && room.goalMode !== "none" && <ListRow icon={Flag} tone="leaf" title="達標就抵達" />}
        </div>
      </Card>

      <SectionTitle>夥伴 · {members.length}</SectionTitle>
      <ul className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {members.map((m) => (
          <li key={m.id} className="flex w-16 shrink-0 flex-col items-center">
            <span className="relative">
              <Avatar name={m.profile.displayName} tone={m.profile.avatarTone} photo={m.profile.avatarPhoto} size="lg" />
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
