"use client";

import { CalendarDays, Flag, Lock, Share2, Ticket } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { InviteSheet } from "@/components/home/InviteSheet";
import { NotifyToaster } from "@/components/notify/NotifyToaster";
import { GOAL_MODES } from "@/components/settings/GoalModePicker";
import { JoinRequests } from "@/components/settings/JoinRequests";
import { NotifySettings } from "@/components/settings/NotifySettings";
import { PushSettings } from "@/components/settings/PushSettings";
import { ReminderSettings } from "@/components/settings/ReminderSettings";
import { RoomManage } from "@/components/settings/RoomManage";
import { RoomSettingsForm } from "@/components/settings/RoomSettingsForm";
import { AppBar, Card, ListRow, SectionTitle } from "@/components/ui/App";
import { Page, PrototypeBadge } from "@/components/ui/Layout";
import { formatDateShort } from "@/lib/dates";
import { getRoom, getRoomMembers, isAdmin } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Room } from "@/lib/types";

/** 非房主看到的房間資訊（唯讀） */
function RoomInfo({ room }: { room: Room }) {
  const mode = GOAL_MODES.find((m) => m.mode === room.goalMode) ?? GOAL_MODES[0];
  return (
    <Card className="py-1.5">
      <div className="divide-y divide-line">
        <ListRow
          icon={CalendarDays}
          title={`${formatDateShort(room.startDate)} – ${room.endDate ? formatDateShort(room.endDate) : "不設期限"}`}
          trailing={<span className="text-[13px] text-ink-500">期間</span>}
        />
        <ListRow icon={mode.Icon} tone={mode.tone} title={mode.label} trailing={<span className="text-[13px] text-ink-500">目標模式</span>} />
        {room.endsOnGoal && <ListRow icon={Flag} tone="leaf" title="達標就抵達" />}
        <ListRow icon={Lock} tone="sand" title="只有房主可以修改" />
      </div>
    </Card>
  );
}

/** 房間設定：房主改房間；所有人改自己的每日提醒、通知與推播 */
export default function RoomSettingsPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const { state } = usePrototype();
  const [inviteOpen, setInviteOpen] = useState(false);
  const room = getRoom(state, roomId);
  if (!room) return null;

  const admin = isAdmin(state, roomId);
  const active = room.status === "active";
  const memberCount = getRoomMembers(state, roomId).length;

  return (
    <Page>
      <NotifyToaster roomId={roomId} />
      <AppBar
        backHref={`/r/${roomId}`}
        title="房間設定"
        subtitle={
          <span className="inline-flex items-center gap-1.5">
            {room.name}
            <PrototypeBadge />
          </span>
        }
      />

      {admin && active && (
        <>
          <JoinRequests roomId={roomId} />
          <SectionTitle>房間</SectionTitle>
        </>
      )}

      {admin && active ? (
        <RoomSettingsForm key={room.id} room={room} memberCount={memberCount} />
      ) : (
        <RoomInfo room={room} />
      )}

      <SectionTitle>提醒</SectionTitle>
      <ReminderSettings roomId={roomId} pushHref="#push" />

      <SectionTitle>我的通知</SectionTitle>
      <NotifySettings roomId={roomId} />

      <div id="push" className="scroll-mt-4">
        <SectionTitle>這台裝置的推播</SectionTitle>
        <PushSettings />
      </div>

      {active && (
        <>
          <SectionTitle>邀請碼</SectionTitle>
          <Card className="py-1.5">
            <ListRow
              icon={Ticket}
              title={<span className="tabular text-[20px] tracking-[0.2em] text-sea-700">{room.inviteCode}</span>}
              subtitle={`${memberCount} / ${room.memberLimit} 人`}
              trailing={<Share2 size={20} className="shrink-0 text-sea-600" aria-hidden />}
              chevron={false}
              onClick={() => setInviteOpen(true)}
              className="min-h-14"
            />
          </Card>
          <InviteSheet room={room} open={inviteOpen} onClose={() => setInviteOpen(false)} />
        </>
      )}

      <RoomManage room={room} />
    </Page>
  );
}
