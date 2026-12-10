import { memo, useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { ChevronUp } from "lucide-react-native";
import { todayKey } from "@paipai/core/dates";
import { snapFeed } from "@paipai/core/selectors";
import type { PrototypeState } from "@paipai/core/types";
import { storage } from "@/lib/storage";
import { palette, radii, useTheme } from "@/theme";
import { spring } from "@/theme/motion";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { PhotoImage } from "./PhotoImage";
import { HANDLE } from "./layout";
import { useT } from "@/i18n";

/**
 * feed 看過的時間（ms）：大家的瞬間頁打開時寫入 MMKV `feed:seenAt`（feed 負責）。
 * 沒有記錄時，「新照片」＝今天別人拍的。
 */
export const FEED_SEEN_KEY = "feed:seenAt";

/**
 * 「大家的瞬間」把手（docs/RN-UX.md §5.1 第 6 列）：grabber＋標題＋最新 3 張小縮圖疊在一起＋新照片數。
 * 往上滑（位移 > 60pt 或速度 > 500）或點一下 → feed。送出照片時 bump 變了，縮圖彈一下。
 *
 * 版面避開分頁列中間凸起的快門鍵：標題靠左、縮圖靠右，grabber 在最上面置中。
 */
export const MomentsHandle = memo(function MomentsHandle({
  state,
  bump,
  onOpen,
}: {
  state: PrototypeState | null;
  bump: number;
  onOpen: () => void;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const { photos, fresh } = useMemo(() => {
    if (!state) return { photos: [], fresh: 0 };
    const feed = snapFeed(state);
    const seen = storage.getNumber(FEED_SEEN_KEY);
    const today = todayKey();
    const fresh = feed.filter((p) => p.userId !== state.currentUserId && (seen ? Date.parse(p.createdAt) > seen : p.date === today)).length;
    return { photos: feed.slice(0, 3), fresh };
  }, [state]);

  const lift = useSharedValue(0);
  const pop = useSharedValue(1);
  useEffect(() => {
    if (!bump || reduce) return;
    pop.value = withSequence(withTiming(1.18, { duration: 120 }), withSpring(1, spring.bouncy));
  }, [bump, reduce, pop]);

  const pan = usePanGesture({
    activeOffsetY: -10,
    failOffsetX: [-24, 24],
    onUpdate: (e) => {
      "worklet";
      lift.value = Math.max(-36, Math.min(0, e.translationY * 0.4));
    },
    onDeactivate: (e) => {
      "worklet";
      if (e.translationY < -60 || e.velocityY < -500) scheduleOnRN(onOpen);
      lift.value = withSpring(0, spring.gentle);
    },
  });

  const liftStyle = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }] }));
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.wrap, { height: HANDLE }, liftStyle]}>
        <PressableScale onPress={onOpen} testID="moments-handle" haptic="light" scaleTo={0.98} accessibilityRole="button" accessibilityLabel={fresh ? tr("camera.everyonesMomentsNewPhotos", { fresh }) : tr("camera.everyonesMoments")} accessibilityHint={tr("camera.swipeUpOrTapTo")} style={styles.press}>
          <View style={[styles.grabber, { backgroundColor: c.line }]} />
          <View style={styles.row}>
            <View style={styles.title}>
              <ChevronUp size={16} color={c.textMuted} strokeWidth={2.6} />
              <Text variant="callout" style={{ fontWeight: "800" }}>
                {tr("camera.everyonesMoments")}
              </Text>
            </View>
            <Animated.View style={[styles.thumbs, popStyle]}>
              {photos.map((p, i) => (
                <PhotoImage
                  key={p.id}
                  id={`handle-${p.id}`}
                  photoRef={p.photo}
                  style={[styles.thumb, { borderColor: c.bg, marginLeft: i ? -10 : 0, transform: [{ rotate: `${(i - 1) * 6}deg` }], zIndex: 3 - i }]}
                />
              ))}
              {fresh > 0 && (
                <View style={styles.badge}>
                  <Text variant="micro" style={{ color: palette.sun700 }} tabular>
                    +{fresh > 99 ? 99 : fresh}
                  </Text>
                </View>
              )}
            </Animated.View>
          </View>
        </PressableScale>
      </Animated.View>
    </GestureDetector>
  );
});

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 18 },
  press: { flex: 1, alignItems: "center" },
  grabber: { width: 36, height: 5, borderRadius: 3, marginBottom: 6 },
  row: { alignSelf: "stretch", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title: { flexDirection: "row", alignItems: "center", gap: 4 },
  thumbs: { flexDirection: "row", alignItems: "center" },
  thumb: { width: 28, height: 28, borderRadius: 8, borderWidth: 2 },
  badge: { marginLeft: 6, height: 20, paddingHorizontal: 7, borderRadius: radii.pill, backgroundColor: palette.sun100, alignItems: "center", justifyContent: "center" },
});
