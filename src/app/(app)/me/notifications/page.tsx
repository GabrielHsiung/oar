"use client";

import { AlarmClock } from "lucide-react";
import { NudgeSettings } from "@/components/profile/NudgeSettings";
import { GroupFooter, GroupTitle, SettingsGroup, SettingsPage, SettingsRow } from "@/components/settings/Grouped";
import { PushSettings } from "@/components/settings/PushSettings";
import { getMyRooms, getProfile } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";

/** 設定 › 通知與敲一下：這台裝置的推播、被敲一下的規則、各房間的每日提醒 */
export default function NotificationSettingsPage() {
  const { state } = usePrototype();
  const me = getProfile(state, state.currentUserId);
  const rooms = getMyRooms(state).filter((r) => r.status === "active");
  const reminderOf = (roomId: string) => state.members.find((m) => m.roomId === roomId && m.userId === state.currentUserId)?.reminderTime ?? null;

  return (
    <SettingsPage title="通知與敲一下">
      <GroupTitle>推播</GroupTitle>
      <PushSettings />

      {me && (
        <>
          <GroupTitle>被敲一下</GroupTitle>
          <NudgeSettings profile={me} />
        </>
      )}

      {rooms.length > 0 && (
        <SettingsGroup title="每日提醒" footer="每個旅程可以設不同的時間；那天還沒有紀錄才會提醒你。">
          {rooms.map((r) => {
            const t = reminderOf(r.id);
            return <SettingsRow key={r.id} icon={AlarmClock} color={t ? "leaf" : "gray"} href={`/r/${r.id}/settings`} title={r.name} value={t ?? "關閉"} />;
          })}
        </SettingsGroup>
      )}
      {rooms.length === 0 && <GroupFooter>加入旅程後，可以在每個旅程設定每日提醒。</GroupFooter>}
    </SettingsPage>
  );
}
