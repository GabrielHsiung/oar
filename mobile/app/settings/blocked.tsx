import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeOut, LinearTransition } from "react-native-reanimated";
import { formatRelative } from "@paipai/core/dates";
import { myBlockedPeople } from "@paipai/core/selectors";
import { useMe } from "@/features/settings/hooks";
import { Empty, Group, SettingsPage } from "@/features/settings/ui";
import { haptics } from "@/lib/haptics";
import { radii, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { Avatar } from "@/ui/Avatar";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Skeleton } from "@/ui/Skeleton";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { useT } from "@/i18n";

/** 設定 › 已封鎖的人：看得到封鎖了誰，一鍵解除（樂觀；對方不會收到通知） */
export default function BlockedScreen() {
  const { tr } = useT();
  const { c } = useTheme();
  const toast = useToast();
  const { state, actions } = useMe();
  const people = useMemo(() => (state ? myBlockedPeople(state) : null), [state]);

  const unblock = (userId: string, name: string) => {
    const r = actions.unblockUser(userId);
    if (!r.ok) {
      haptics.warning();
      return toast(r.error);
    }
    haptics.success();
    toast(tr("settings.unblocked", { name }));
  };

  return (
    <SettingsPage title={tr("settings.blockedPeople")}>
      {people === null ? (
        <Group>
          {[0, 1].map((i) => (
            <View key={i} style={styles.row}>
              <Skeleton width={44} height={44} radius={22} />
              <View style={{ flex: 1, gap: 6 }}>
                <Skeleton width="40%" height={15} />
                <Skeleton width="25%" height={12} />
              </View>
            </View>
          ))}
        </Group>
      ) : people.length === 0 ? (
        <Empty art={<Mascot mood="happy" size={92} />} title={tr("settings.youHaventBlockedAnyone")} body={tr("settings.ifSomeoneMakesYouUncomfortable")} />
      ) : (
        <Group
          inset={76}
          footer={tr("settings.youWontSeeEachOthers")}
        >
          {people.map((p) => {
            const name = p.profile?.displayName ?? tr("settings.formerUser");
            return (
              <Animated.View key={p.id} exiting={FadeOut.duration(dur.fast)} layout={LinearTransition.duration(dur.base)} style={styles.row}>
                <Avatar profile={p.profile} size={44} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="body" numberOfLines={1}>
                    {name}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {tr("settings.blocked", { relative: formatRelative(p.createdAt) })}</Text>
                </View>
                <PressableScale haptic="select" onPress={() => unblock(p.blockedId, name)} accessibilityLabel={tr("settings.unblock", { name })} style={[styles.pill, { backgroundColor: c.primarySoft }]}>
                  <Text variant="caption" style={{ color: c.primaryPressed, fontWeight: "800" }}>
                    {tr("settings.unblock2")}
                  </Text>
                </PressableScale>
              </Animated.View>
            );
          })}
        </Group>
      )}
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, minHeight: 66, paddingVertical: 10 },
  pill: { height: 34, paddingHorizontal: 14, borderRadius: radii.pill, alignItems: "center", justifyContent: "center" },
});
