import { useMemo, useState } from "react";
import { View } from "react-native";
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";
import { AlarmClock, BellRing, Hand } from "lucide-react-native";
import { getMyRooms } from "@paipai/core/selectors";
import { usePushStatus } from "@/features/push";
import { PushSettingsGroup } from "@/features/push/PushSettingsGroup";
import { NotifySettingsGroups } from "@/features/notify/NotifySettingsGroups";
import { useMe } from "@/features/settings/hooks";
import { clockLabel, NUDGE_GAPS } from "@/features/settings/prefs";
import { ReminderSheet } from "@/features/settings/sheets";
import { ChoiceRow, Group, ICON, Row, SettingsPage, SwitchRow } from "@/features/settings/ui";
import { haptics } from "@/lib/haptics";
import { dur } from "@/theme/motion";
import { Skeleton } from "@/ui/Skeleton";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { useT } from "@/i18n";

/**
 * 設定 › 通知與敲一下：
 * - 推播到這台裝置（M3）：src/features/push/PushSettingsGroup（權限、token 註冊／刪除；系統設定關掉時帶去系統設定）。
 * - 推播分類、勿擾時段、每天最多幾則（M4）：src/features/notify/NotifySettingsGroups（存在伺服器 push_prefs）。
 * - 被敲一下：多久能被同一個人敲一次（隨時／1 分／10 分／1 小時／不接受）、被敲時要不要推播。
 * - 每日提醒：每個進行中的旅程各自的時間（那天還沒紀錄才提醒）。
 * 切換即存（樂觀），Toast 說明設定了什麼。
 */
export default function NotificationsScreen() {
  const { tr } = useT();
  const toast = useToast();
  const { state, me, actions } = useMe();
  const [editing, setEditing] = useState<string | null>(null);

  const rooms = useMemo(() => {
    if (!state) return null;
    return getMyRooms(state)
      .filter((r) => r.status === "active")
      .map((r) => ({ room: r, time: state.members.find((m) => m.roomId === r.id && m.userId === state.currentUserId)?.reminderTime ?? null }));
  }, [state]);

  const gap = me?.nudgeGapSeconds ?? 0;
  const off = gap === -1;
  const push = me?.nudgePush ?? true;
  // 這台裝置現在收不收得到推播（上面「推播到這台裝置」的狀態）：說明文字照實講
  const device = usePushStatus().registered;

  const save = (patch: { nudgeGapSeconds?: number; nudgePush?: boolean }, msg: string) => {
    const r = actions.updateProfile(patch);
    if (!r.ok) {
      haptics.warning();
      return toast(r.error);
    }
    toast(msg);
  };

  const editingRoom = rooms?.find((x) => x.room.id === editing) ?? null;

  return (
    <SettingsPage title={tr("settings.notificationsKnocks")}>
      <PushSettingsGroup />
      <NotifySettingsGroups />

      <Group title={tr("settings.knocks")} inset={18} footer={tr("settings.friendsCanKnockOnYour")}>
        {me
          ? NUDGE_GAPS.map((g) => (
              <ChoiceRow
                key={g.value}
                title={g.label}
                subtitle={g.value === gap ? g.hint : undefined}
                selected={g.value === gap}
                onSelect={() => save({ nudgeGapSeconds: g.value }, g.value === -1 ? tr("settings.knocksTurnedOff") : tr("settings.set", { short: g.short }))}
              />
            ))
          : [0, 1, 2, 3, 4].map((i) => (
              <View key={i} style={{ height: 54, justifyContent: "center", paddingHorizontal: 18 }}>
                <Skeleton width={`${50 + i * 8}%`} height={16} />
              </View>
            ))}
      </Group>

      <Group>
        <SwitchRow
          icon={off ? Hand : BellRing}
          iconColor={push && !off ? ICON.leaf : ICON.gray}
          title={tr("settings.sendAPushWhenSomeone")}
          subtitle={off ? tr("settings.notAcceptingKnocksRightNow") : push ? (device ? tr("settings.yourPhoneWillGetA") : tr("settings.turnOnPushToThis")) : tr("settings.onlyInTheAppsNotifications")}
          on={push && !off}
          disabled={off || !me}
          onChange={(v) => save({ nudgePush: v }, v ? tr("settings.youllGetAPushWhen") : tr("settings.noPushForKnocksJust"))}
        />
      </Group>

      <Animated.View layout={LinearTransition.duration(dur.base)}>
        {rooms === null ? (
          <Group title={tr("common.dailyReminder")}>
            <View style={{ height: 54, justifyContent: "center", paddingHorizontal: 18 }}>
              <Skeleton width="60%" height={16} />
            </View>
          </Group>
        ) : rooms.length > 0 ? (
          <Animated.View entering={FadeIn.duration(dur.fast)} exiting={FadeOut.duration(dur.fast)}>
            <Group title={tr("common.dailyReminder")} footer={tr("settings.eachJourneyCanHaveIts")}>
              {rooms.map(({ room, time }) => (
                <Row
                  key={room.id}
                  icon={AlarmClock}
                  iconColor={time ? ICON.leaf : ICON.gray}
                  title={room.name}
                  value={time ? clockLabel(time) : tr("common.off")}
                  onPress={() => setEditing(room.id)}
                />
              ))}
            </Group>
          </Animated.View>
        ) : (
          <Text variant="caption" color="textMuted" style={{ marginTop: 22, marginHorizontal: 16 }}>
            {tr("settings.onceYouJoinAJourney")}
          </Text>
        )}
      </Animated.View>

      <ReminderSheet roomId={editing} roomName={editingRoom?.room.name ?? ""} current={editingRoom?.time ?? null} onClose={() => setEditing(null)} />
    </SettingsPage>
  );
}
