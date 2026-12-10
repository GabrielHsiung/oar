import { memo, useEffect } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import type { TeamMemberToday } from "@paipai/core/selectors";
import { palette } from "@/theme";
import { Avatar } from "@/ui/Avatar";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { STATUS_WORD } from "../labels";
import { tr, useT } from "@/i18n";

/** 「4 人裡 2 人完成了 ✨」；全完成「今天大家都做到了 🎉」（不寫還有幾人沒做） */
export function teamLine(team: TeamMemberToday[]): string {
  const done = team.filter((t) => t.status === "done").length;
  const going = team.filter((t) => t.status === "active").length;
  if (team.length > 1 && done === team.length) return tr("roomHome.everyoneMadeItToday");
  if (done === 0 && going > 0) return tr("roomHome.onTheMove", { going });
  if (done === 0) return tr("roomHome.whollBeFirstToSet");
  return tr("roomHome.ofDone", { count: team.length, done });
}

function ringColor(s: TeamMemberToday["status"]) {
  switch (s) {
    case "done":
      return palette.leaf500;
    case "active":
      return palette.coral400;
    case "resting":
      return palette.sea200;
    case "in_progress":
      return palette.sun400;
    default:
      return palette.ink300;
  }
}

function LiveDot() {
  const reduce = useReducedMotion();
  const o = useSharedValue(1);
  useEffect(() => {
    if (reduce) return;
    o.value = withRepeat(withTiming(0.25, { duration: 800, easing: Easing.inOut(Easing.ease) }), -1, true);
    return () => cancelAnimation(o);
  }, [o, reduce]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[styles.live, style]} />;
}

/**
 * 今天團隊（RN-UX §6.2）：橫列頭像 56＋狀態環（完成 leaf、前進中 coral 脈動、休息 🌙、還沒＝虛線）。
 * 第一個是「我」；點人 → PokeSheet（自己 → 去任務）。
 */
export const TeamRow = memo(function TeamRow({
  team,
  me,
  onPerson,
  onMe,
}: {
  team: TeamMemberToday[];
  me: string;
  onPerson: (t: TeamMemberToday) => void;
  onMe: () => void;
}) {
  const { tr } = useT();
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {team.map((t) => {
          const isMe = t.member.userId === me;
          const color = ringColor(t.status);
          const dashed = t.status === "not_started";
          const name = isMe ? tr("common.me") : t.member.profile.displayName;
          return (
            <PressableScale
              key={t.member.userId}
              haptic="light"
              onPress={() => (isMe ? onMe() : onPerson(t))}
              accessibilityLabel={tr("roomHome.memberA11y", { name, v: STATUS_WORD[t.status], v2: t.streak ? tr("roomHome.dayStreak", { streak: t.streak }) : "" })}
              style={styles.person}
            >
              <View style={[styles.ring, { borderColor: color, borderStyle: dashed ? "dashed" : "solid" }]}>
                <Avatar profile={t.member.profile} size={50} />
                {t.status === "active" && <LiveDot />}
                {t.status === "resting" && (
                  <View style={styles.badge}>
                    <Text style={{ fontSize: 11 }}>🌙</Text>
                  </View>
                )}
                {t.status === "done" && (
                  <View style={[styles.badge, { backgroundColor: palette.leaf500 }]}>
                    <Text style={{ fontSize: 10, color: "#fff", fontWeight: "800" }}>✓</Text>
                  </View>
                )}
              </View>
              <Text variant="micro" numberOfLines={1} style={{ marginTop: 6, maxWidth: 64 }}>
                {name}
              </Text>
              <Text variant="micro" color="textMuted" style={{ fontWeight: "500" }} numberOfLines={1}>
                {t.streak > 1 ? `🔥${t.streak}` : STATUS_WORD[t.status]}
              </Text>
            </PressableScale>
          );
        })}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { paddingHorizontal: 16, gap: 12 },
  person: { alignItems: "center", width: 64 },
  ring: { width: 60, height: 60, borderRadius: 30, borderWidth: 2.5, alignItems: "center", justifyContent: "center" },
  live: { position: "absolute", right: 0, top: 0, width: 14, height: 14, borderRadius: 7, backgroundColor: palette.coral400, borderWidth: 2, borderColor: "#fff" },
  badge: { position: "absolute", right: -2, bottom: -2, width: 20, height: 20, borderRadius: 10, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#fff" },
});
