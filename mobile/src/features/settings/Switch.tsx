import { memo, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { palette, shadow } from "@/theme";
import { dur, spring } from "@/theme/motion";

const W = 51;
const H = 31;
const KNOB = 27;

/**
 * iOS 風格開關（純外觀；按的動作交給外層整列 PressableScale，觸控目標＝整列）。
 * 滑塊與底色都在 UI 執行緒用 snappy 彈簧動；減少動態時改短淡入。
 */
export const Switch = memo(function Switch({ on, disabled }: { on: boolean; disabled?: boolean }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.value = reduce ? withTiming(on ? 1 : 0, { duration: dur.fast }) : withSpring(on ? 1 : 0, spring.snappy);
  }, [on, p, reduce]);
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(p.value, [0, 1], [palette.sand300, palette.leaf500]) }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: 2 + (W - KNOB - 4) * p.value }] }));
  return (
    <View style={{ opacity: disabled ? 0.45 : 1 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.track, track]}>
        <Animated.View style={[styles.knob, shadow("press", "#000"), knob]} />
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  track: { width: W, height: H, borderRadius: H / 2, justifyContent: "center" },
  knob: { width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: palette.white },
});
