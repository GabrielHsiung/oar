import { memo, useEffect, useRef } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { Image } from "expo-image";
import { shadow } from "@/theme";
import { spring } from "@/theme/motion";

export interface DropData {
  key: string;
  uri: string;
}

/**
 * 送出的那一刻（docs/RN-UX.md §5.1 步驟 6）：方框裡的照片縮成拍立得、往右下 6° 旋轉「掉」進瞬間把手（約 380ms），
 * 掉到之後 onLanded（把手縮圖彈一下）。樂觀：動作已經成功才播。pointerEvents none。
 */
export const DropShot = memo(function DropShot({
  data,
  from,
  to,
  onLanded,
}: {
  data: DropData;
  from: { x: number; y: number; size: number };
  to: { x: number; y: number };
  onLanded: () => void;
}) {
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  const r = useSharedValue(0);
  const landedRef = useRef(onLanded);
  landedRef.current = onLanded;
  useEffect(() => {
    const land = () => landedRef.current();
    if (reduce) {
      p.value = withTiming(1, { duration: 160 }, (done) => {
        if (done) scheduleOnRN(land);
      });
      return;
    }
    r.value = withSpring(6, spring.bouncy);
    p.value = withTiming(1, { duration: 380, easing: Easing.bezier(0.5, 0, 0.75, 0) }, (done) => {
      if (done) scheduleOnRN(land);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.key]);

  const end = 36 / from.size;
  const style = useAnimatedStyle(() => {
    const k = p.value;
    const cx = from.x + from.size / 2;
    const cy = from.y + from.size / 2;
    // 先縮成拍立得（前 30%），再沿著弧線掉下去
    const s = reduce ? 1 - k * 0.2 : k < 0.3 ? 1 - (k / 0.3) * 0.25 : 0.75 - ((k - 0.3) / 0.7) * (0.75 - end);
    return {
      opacity: reduce ? 1 - k : k > 0.85 ? 1 - (k - 0.85) / 0.15 : 1,
      transform: [
        { translateX: (to.x - cx) * k * k },
        { translateY: (to.y - cy) * k },
        { rotate: `${r.value}deg` },
        { scale: s },
      ],
    };
  });

  return (
    <Animated.View pointerEvents="none" style={[styles.card, { left: from.x, top: from.y, width: from.size, height: from.size }, shadow("float", "#000"), style]}>
      <Image source={{ uri: data.uri }} contentFit="cover" style={styles.photo} />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  card: { position: "absolute", padding: 10, paddingBottom: 30, borderRadius: 18, backgroundColor: "#fffdf8", zIndex: 40 },
  photo: { flex: 1, borderRadius: 10 },
});
