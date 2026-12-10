import { memo, useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
  SlideInDown,
  SlideOutUp,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useNetInfo } from "@react-native-community/netinfo";
import { ChevronDown, Lock } from "lucide-react-native";
import { palette, radii, shadow, useTheme } from "@/theme";
import { dur, spring } from "@/theme/motion";
import { PressableScale } from "@/ui/PressableScale";
import { Skeleton } from "@/ui/Skeleton";
import { Text } from "@/ui/Text";
import { PhotoImage } from "./PhotoImage";
import { feel } from "./feel";
import { TOP } from "./layout";
import { useT } from "@/i18n";

const short = (s: string, n: number) => (Array.from(s).length > n ? Array.from(s).slice(0, n).join("") + "…" : s);

/**
 * 頂列 44pt（docs/RN-UX.md §5.1）：左「房間膠囊」、中間離線小膠囊（只有離線時）、右「🔥 天數」。
 * 不放問候語、品牌字、日期大標。
 */
export const TopBar = memo(function TopBar({
  loading,
  roomName,
  roomCover,
  roomId,
  locked,
  single,
  streak,
  onRoom,
  onStreak,
}: {
  loading: boolean;
  roomName: string | null;
  roomCover: string | null;
  roomId: string | null;
  locked: boolean;
  single: boolean;
  streak: number;
  onRoom: () => void;
  onStreak: () => void;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const net = useNetInfo();
  const offline = net.isConnected === false;
  return (
    <View style={[styles.top, { height: TOP }]}>
      {loading ? (
        <Skeleton width={140} height={36} radius={radii.pill} />
      ) : (
        <Animated.View layout={LinearTransition.springify().damping(spring.snappy.damping).stiffness(spring.snappy.stiffness).mass(spring.snappy.mass)}>
          <PressableScale
            onPress={onRoom}
            testID="room-picker"
            haptic="select"
            accessibilityLabel={roomName ? tr("camera.currentJourney", { roomName, v: locked ? tr("camera.cantSwitchWhileTiming") : tr("camera.tapToSwitch") }) : tr("camera.chooseAJourney")}
            style={[styles.capsule, { backgroundColor: c.surface }, shadow("press", c.shadow)]}
          >
            <View style={styles.cover}>
              {roomCover && roomId ? (
                <PhotoImage photoRef={roomCover} id={`chip-${roomId}`} style={StyleSheet.absoluteFill} />
              ) : (
                <LinearGradient colors={[palette.sea200, palette.sea400]} style={StyleSheet.absoluteFill} />
              )}
            </View>
            <Animated.Text key={roomName ?? "none"} entering={FadeIn.duration(dur.fast)} numberOfLines={1} style={[styles.name, { color: c.text }]}>
              {roomName ? short(roomName, 10) : tr("camera.noJourneysYet")}
            </Animated.Text>
            {locked ? <Lock size={15} color={palette.coral400} strokeWidth={2.6} /> : !single ? <ChevronDown size={18} color={c.textMuted} /> : null}
          </PressableScale>
        </Animated.View>
      )}

      <View style={styles.middle} pointerEvents="none">
        {offline && (
          <Animated.View entering={FadeIn.duration(dur.fast)} exiting={FadeOut.duration(dur.fast)} style={[styles.offline, { backgroundColor: c.surface }]}>
            <Text variant="micro" color="textMuted" numberOfLines={1}>
              {tr("camera.offlinePhotosWillBeSaved")}
            </Text>
          </Animated.View>
        )}
      </View>

      {!loading && <StreakChip days={streak} roomId={roomId} onPress={onStreak} />}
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
    <PressableScale onPress={onPress} haptic="light" accessibilityLabel={days > 0 ? tr("camera.dayStreak", { days }) : tr("camera.finishATaskTodayTo")} style={[styles.streak, { backgroundColor: days > 0 ? palette.sun100 : palette.sand100 }]}>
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
  capsule: { flexDirection: "row", alignItems: "center", gap: 8, height: 38, paddingLeft: 8, paddingRight: 10, borderRadius: radii.pill },
  cover: { width: 22, height: 22, borderRadius: 11, overflow: "hidden", backgroundColor: palette.sea100 },
  name: { fontSize: 15, lineHeight: 20, fontWeight: "700", maxWidth: 170 },
  middle: { flex: 1, alignItems: "center", paddingHorizontal: 6 },
  offline: { height: 24, paddingHorizontal: 10, borderRadius: radii.pill, alignItems: "center", justifyContent: "center" },
  streak: { flexDirection: "row", alignItems: "center", height: 34, paddingHorizontal: 12, borderRadius: radii.pill, gap: 4 },
  flame: { fontSize: 16 },
  digits: { height: 22, overflow: "hidden", justifyContent: "center", minWidth: 12 },
  days: { fontSize: 16, lineHeight: 22, fontWeight: "800", fontVariant: ["tabular-nums"] },
});
