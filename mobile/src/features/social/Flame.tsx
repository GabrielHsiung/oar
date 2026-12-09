import { memo, useEffect, useId } from "react";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { palette } from "@/theme";

/**
 * 🔥 連續天數的火焰（網頁 streak/Flame.tsx 的 RN 版）。
 * lit＝今天已經算進去：黃→珊瑚漸層＋輕輕搖曳（UI 執行緒）；沒亮＝灰色、靜止。減少動態時不動。
 */
export const Flame = memo(function Flame({ lit, size = 20 }: { lit: boolean; size?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const reduce = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (!lit || reduce) {
      t.value = 0;
      return;
    }
    t.value = withRepeat(withSequence(withTiming(1, { duration: 540, easing: Easing.inOut(Easing.sin) }), withTiming(-1, { duration: 720, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 540 })), -1, false);
  }, [lit, reduce, t]);
  const anim = useAnimatedStyle(() => ({
    transform: [{ scaleX: 1 - 0.03 * t.value }, { scaleY: 1 + 0.05 * Math.max(0, t.value) - 0.03 * Math.max(0, -t.value) }, { skewX: `${-2 * t.value}deg` }],
  }));
  return (
    <Animated.View style={[{ width: size, height: size, transformOrigin: "50% 100%" }, anim]}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Defs>
          <LinearGradient id={`fo${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={lit ? palette.sun400 : palette.sand300} />
            <Stop offset="0.55" stopColor={lit ? palette.coral400 : palette.sand300} />
            <Stop offset="1" stopColor={lit ? palette.coral700 : palette.ink300} />
          </LinearGradient>
          <LinearGradient id={`fi${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={lit ? palette.sun100 : palette.white} />
            <Stop offset="1" stopColor={lit ? palette.sun400 : palette.sand200} />
          </LinearGradient>
        </Defs>
        <Path
          d="M12 1.8c.7 3.3 2.7 5 4.4 6.9 1.8 1.9 3.3 4.1 3.3 6.8 0 4-3.3 6.7-7.7 6.7s-7.7-2.6-7.7-6.5c0-2.4 1.1-4.2 2.6-5.6.3 1.6 1.1 2.8 2.4 3.3-.5-4 1-7.9 2.7-11.6Z"
          fill={`url(#fo${id})`}
        />
        <Path
          d="M12.2 11.4c.4 1.8 1.6 2.8 2.6 3.8.8.9 1.2 1.7 1.2 2.8 0 2-1.7 3.4-3.9 3.4s-3.8-1.3-3.8-3.3c0-1.2.6-2.1 1.5-2.9.2.8.6 1.3 1.2 1.6-.2-2 .3-3.8 1.2-5.4Z"
          fill={`url(#fi${id})`}
        />
      </Svg>
    </Animated.View>
  );
});
