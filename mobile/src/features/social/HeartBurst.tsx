import { memo, useEffect } from "react";
import { StyleSheet, Text as RNText, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { spring } from "@/theme/motion";

const PARTICLES = ["💖", "✨", "❤️", "✨", "💗", "✨"];

/**
 * 雙擊愛心（RN-UX §5.5）：大愛心 scale 0→1.2→1（spring.bouncy），600ms 後往上淡出；
 * 六顆小愛心／星星往外散開。全部在 UI 執行緒；減少動態時只淡入淡出。不吃點擊。
 */
export const HeartBurst = memo(function HeartBurst({ x, y, size = 96, onDone }: { x: number; y: number; size?: number; onDone: () => void }) {
  const reduce = useReducedMotion();
  const s = useSharedValue(0);
  const o = useSharedValue(0);
  const lift = useSharedValue(0);
  const p = useSharedValue(0);

  useEffect(() => {
    const finish = (done?: boolean) => {
      "worklet";
      if (done) scheduleOnRN(onDone);
    };
    if (reduce) {
      s.value = 1;
      o.value = withSequence(withTiming(1, { duration: 140 }), withDelay(420, withTiming(0, { duration: 160 }, finish)));
      return;
    }
    o.value = withSequence(withTiming(1, { duration: 80 }), withDelay(560, withTiming(0, { duration: 220 }, finish)));
    s.value = withSequence(withSpring(1.2, { ...spring.bouncy }), withSpring(1, spring.bouncy));
    lift.value = withDelay(600, withTiming(-36, { duration: 240, easing: Easing.in(Easing.quad) }));
    p.value = withDelay(80, withTiming(1, { duration: 720, easing: Easing.out(Easing.cubic) }));
    // 只在掛載時跑一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const main = useAnimatedStyle(() => ({
    opacity: o.value,
    transform: [{ translateY: lift.value }, { scale: s.value }, { rotate: `${interpolate(s.value, [0, 1.2, 1], [-12, 6, 0])}deg` }],
  }));

  return (
    <View pointerEvents="none" style={[styles.anchor, { left: x, top: y }]}>
      {!reduce && PARTICLES.map((e, i) => <Particle key={i} i={i} p={p} emoji={e} dist={size * 0.78 + (i % 2) * size * 0.22} />)}
      <Animated.View style={[styles.center, main]}>
        <RNText style={{ fontSize: size, lineHeight: size * 1.15 }} allowFontScaling={false}>
          ❤️
        </RNText>
      </Animated.View>
    </View>
  );
});

function Particle({ i, p, emoji, dist }: { i: number; p: SharedValue<number>; emoji: string; dist: number }) {
  const angle = (i / PARTICLES.length) * Math.PI * 2 - Math.PI / 2;
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0, 0.25, 1], [0, 1, 0]),
    transform: [
      { translateX: Math.cos(angle) * dist * p.value },
      { translateY: Math.sin(angle) * dist * p.value },
      { scale: interpolate(p.value, [0, 0.25, 1], [0.3, 1, 0.6]) },
    ],
  }));
  return (
    <Animated.View style={[styles.center, style]}>
      <RNText style={styles.particle} allowFontScaling={false}>
        {emoji}
      </RNText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  anchor: { position: "absolute", width: 0, height: 0, alignItems: "center", justifyContent: "center" },
  center: { position: "absolute", alignItems: "center", justifyContent: "center", width: 240, height: 240 },
  particle: { fontSize: 22 },
});
