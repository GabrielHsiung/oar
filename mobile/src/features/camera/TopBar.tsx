import { memo, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  SlideInDown,
  SlideOutUp,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useNetInfo } from "@react-native-community/netinfo";
import { palette, radii, useTheme } from "@/theme";
import { dur, spring } from "@/theme/motion";
import { PressableScale } from "@/ui/PressableScale";
import { Mascot } from "@/ui/Mascot";
import { Text } from "@/ui/Text";
import { feel } from "./feel";
import { TOP } from "./layout";
import { useT } from "@/i18n";

const WEEKDAY = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

/** 跨午夜自動換日期 */
function useToday() {
  const [d, setD] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setD(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  return d;
}

/**
 * 頂列 48pt（2026-12-10 改版，回到網頁版的樣子）：左「🦭 今天 12月10日 週三」、中間離線小膠囊（只有離線時）、
 * 右「🔥 天數」（目前這個旅程）。要拍給哪個旅程改由下面一排房間泡泡選（RoomBubbles）。
 */
export const TopBar = memo(function TopBar({
  loading,
  roomId,
  streak,
  onStreak,
}: {
  loading: boolean;
  roomId: string | null;
  streak: number;
  onStreak: () => void;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const net = useNetInfo();
  const offline = net.isConnected === false;
  const d = useToday();
  return (
    <View style={[styles.top, { height: TOP }]}>
      <View style={styles.today} accessibilityRole="header">
        <Mascot mood="happy" size={30} />
        <Text variant="headline" style={{ fontWeight: "800" }}>
          {tr("common.today")}
        </Text>
        <Text variant="callout" color="textMuted" tabular style={{ fontWeight: "600" }}>
          {tr("camera.todayDate", { m: d.getMonth() + 1, d: d.getDate(), w: tr(`common.${WEEKDAY[d.getDay()]}`) })}
        </Text>
      </View>

      <View style={styles.middle} pointerEvents="none">
        {offline && (
          <Animated.View entering={FadeIn.duration(dur.fast)} exiting={FadeOut.duration(dur.fast)} style={[styles.offline, { backgroundColor: c.surface }]}>
            <Text variant="micro" color="textMuted" numberOfLines={1}>
              {tr("camera.offlinePhotosWillBeSaved")}
            </Text>
          </Animated.View>
        )}
      </View>

      {!loading && roomId && <StreakChip days={streak} roomId={roomId} onPress={onStreak} />}
    </View>
  );
});

/** 🔥 天數：今天第一次完成時數字往上翻（舊的上滑出、新的下滑入），火苗放大 1.4 再回來＋Success */
const StreakChip = memo(function StreakChip({ days, roomId, onPress }: { days: number; roomId: string | null; onPress: () => void }) {
  const { tr } = useT();
  const reduce = useReducedMotion();
  const prev = useRef<{ roomId: string | null; days: number } | null>(null);
  const flame = useSharedValue(1);
  const flameStyle = useAnimatedStyle(() => ({ transform: [{ scale: flame.value }] }));
  const animate = prev.current !== null && prev.current.roomId === roomId && days > prev.current.days;

  useEffect(() => {
    const p = prev.current;
    prev.current = { roomId, days };
    if (!p || p.roomId !== roomId || days <= p.days) return;
    feel.success();
    if (!reduce) flame.value = withSequence(withTiming(1.4, { duration: dur.fast }), withSpring(1, spring.snappy));
  }, [days, roomId, reduce, flame]);

  return (
    <PressableScale onPress={onPress} haptic="light" testID="camera-streak" accessibilityLabel={days > 0 ? tr("camera.dayStreak", { days }) : tr("camera.finishATaskTodayTo")} style={[styles.streak, { backgroundColor: days > 0 ? palette.sun100 : palette.sand100 }]}>
      <Animated.Text style={[styles.flame, flameStyle, days === 0 && { opacity: 0.45 }]}>🔥</Animated.Text>
      <View style={styles.digits}>
        <Animated.Text
          key={`${roomId}:${days}`}
          entering={animate && !reduce ? SlideInDown.springify().damping(spring.snappy.damping).stiffness(spring.snappy.stiffness) : undefined}
          exiting={!reduce ? SlideOutUp.duration(dur.fast) : undefined}
          style={[styles.days, { color: days > 0 ? palette.sun700 : palette.ink500 }]}
        >
          {days}
        </Animated.Text>
      </View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16 },
  today: { flexDirection: "row", alignItems: "center", gap: 6 },
  middle: { flex: 1, alignItems: "center", paddingHorizontal: 6 },
  offline: { height: 24, paddingHorizontal: 10, borderRadius: radii.pill, alignItems: "center", justifyContent: "center" },
  streak: { flexDirection: "row", alignItems: "center", height: 34, paddingHorizontal: 12, borderRadius: radii.pill, gap: 4 },
  flame: { fontSize: 16 },
  digits: { height: 22, overflow: "hidden", justifyContent: "center", minWidth: 12 },
  days: { fontSize: 16, lineHeight: 22, fontWeight: "800", fontVariant: ["tabular-nums"] },
});
