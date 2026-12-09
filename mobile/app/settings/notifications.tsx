import { useMemo, useState } from "react";
import { View } from "react-native";
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";
import { AlarmClock, BellRing, Hand, Smartphone } from "lucide-react-native";
import { getMyRooms } from "@paipai/core/selectors";
import { useMe } from "@/features/settings/hooks";
import { clockLabel, NUDGE_GAPS } from "@/features/settings/prefs";
import { ReminderSheet } from "@/features/settings/sheets";
import { ChoiceRow, Group, ICON, Row, SettingsPage, SwitchRow } from "@/features/settings/ui";
import { haptics } from "@/lib/haptics";
import { dur } from "@/theme/motion";
import { Skeleton } from "@/ui/Skeleton";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";

/**
 * 設定 › 通知與敲一下：
 * - 推播到這台裝置：原生推播在 M3 接上（FCM／APNs）；現在先顯示「即將推出」，不假裝開好了。
 * - 被敲一下：多久能被同一個人敲一次（隨時／1 分／10 分／1 小時／不接受）、被敲時要不要推播。
 * - 每日提醒：每個進行中的旅程各自的時間（那天還沒紀錄才提醒）。
 * 切換即存（樂觀），Toast 說明設定了什麼。
 */
export default function NotificationsScreen() {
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
    <SettingsPage title="通知與敲一下">
      <Group title="推播" footer="原生推播（朋友剛拍了、被敲一下、每日提醒）會在下一版開放。現在通知會先留在 App 裡。">
        <Row
          icon={Smartphone}
          iconColor={ICON.coral}
          title="推播到這台裝置"
          subtitle="即將推出"
          trailing={
            <View style={{ paddingHorizontal: 10, height: 26, borderRadius: 13, justifyContent: "center", backgroundColor: "rgba(255,204,26,0.25)" }}>
              <Text variant="micro" style={{ color: "#8a6500" }}>
                即將推出
              </Text>
            </View>
          }
        />
      </Group>

      <Group title="被敲一下" inset={18} footer="朋友在限時動態或朋友列可以敲你一下 👋 對方不會知道你設定了多久。">
        {me
          ? NUDGE_GAPS.map((g) => (
              <ChoiceRow
                key={g.value}
                title={g.label}
                subtitle={g.value === gap ? g.hint : undefined}
                selected={g.value === gap}
                onSelect={() => save({ nudgeGapSeconds: g.value }, g.value === -1 ? "已關閉敲一下" : `已設定：${g.short}`)}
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
          title="被敲時推播通知我"
          subtitle={off ? "目前不接受敲一下" : push ? "手機會跳通知（推播開放後）" : "只留在 App 的通知裡"}
          on={push && !off}
          disabled={off || !me}
          onChange={(v) => save({ nudgePush: v }, v ? "被敲時會推播通知你" : "被敲時不推播，只留在通知裡")}
        />
      </Group>

      <Animated.View layout={LinearTransition.duration(dur.base)}>
        {rooms === null ? (
          <Group title="每日提醒">
            <View style={{ height: 54, justifyContent: "center", paddingHorizontal: 18 }}>
              <Skeleton width="60%" height={16} />
            </View>
          </Group>
        ) : rooms.length > 0 ? (
          <Animated.View entering={FadeIn.duration(dur.fast)} exiting={FadeOut.duration(dur.fast)}>
            <Group title="每日提醒" footer="每個旅程可以設不同的時間；那天還沒有紀錄才會提醒你。">
              {rooms.map(({ room, time }) => (
                <Row
                  key={room.id}
                  icon={AlarmClock}
                  iconColor={time ? ICON.leaf : ICON.gray}
                  title={room.name}
                  value={time ? clockLabel(time) : "關閉"}
                  onPress={() => setEditing(room.id)}
                />
              ))}
            </Group>
          </Animated.View>
        ) : (
          <Text variant="caption" color="textMuted" style={{ marginTop: 22, marginHorizontal: 16 }}>
            加入旅程後，可以在這裡設定每個旅程的每日提醒。
          </Text>
        )}
      </Animated.View>

      <ReminderSheet roomId={editing} roomName={editingRoom?.room.name ?? ""} current={editingRoom?.time ?? null} onClose={() => setEditing(null)} />
    </SettingsPage>
  );
}
