import { useCallback } from "react";
import { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import { haptics } from "@/lib/haptics";

/** 輸入錯誤時左右抖 3 下（±6pt，共 240ms）＋ Warning 觸感（docs/RN-UX.md §5.4） */
export function useShake() {
  const reduce = useReducedMotion();
  const x = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const shake = useCallback(() => {
    haptics.warning();
    if (reduce) return;
    const d = 40;
    x.value = withSequence(
      withTiming(-6, { duration: d }),
      withTiming(6, { duration: d }),
      withTiming(-6, { duration: d }),
      withTiming(6, { duration: d }),
      withTiming(-3, { duration: d }),
      withTiming(0, { duration: d }),
    );
  }, [reduce, x]);
  return { style, shake };
}
