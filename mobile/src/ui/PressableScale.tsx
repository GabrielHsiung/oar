import { memo, type ReactNode } from "react";
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { haptics } from "@/lib/haptics";
import { spring } from "@/theme/motion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableScaleProps extends Omit<PressableProps, "style" | "children"> {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** 按下時縮到多少（預設 0.96） */
  scaleTo?: number;
  /** 按下時的震動；false＝不震 */
  haptic?: "light" | "medium" | "select" | false;
  /** 平常微歪幾度（拍立得）；按下時轉正 */
  tilt?: number;
}

/**
 * 所有可以按的東西的基底：按下時在 UI 執行緒用彈簧縮小（不經過 JS 動畫），放開彈回。
 * 給 tilt 時平常微歪、按下轉正（旅程牆的拍立得）。
 * 減少動態（系統設定）時不縮放。
 */
export const PressableScale = memo(function PressableScale({
  children,
  style,
  scaleTo = 0.96,
  haptic = "light",
  tilt = 0,
  onPressIn,
  onPressOut,
  onPress,
  disabled,
  ...rest
}: PressableScaleProps) {
  const reduce = useReducedMotion();
  // p：0＝放開、1＝按下（彈簧可以稍微超過，所以縮放與轉正都有一點彈性）
  const p = useSharedValue(0);
  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + (scaleTo - 1) * p.value }, { rotate: `${tilt * (1 - p.value)}deg` }],
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...rest}
      disabled={disabled}
      onPressIn={(e) => {
        if (!reduce) p.value = withSpring(1, spring.press);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        p.value = withSpring(0, spring.press);
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic) haptics[haptic]();
        onPress?.(e);
      }}
      style={[style, animated, disabled && { opacity: 0.55 }]}
    >
      {children}
    </AnimatedPressable>
  );
});
