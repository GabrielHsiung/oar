/**
 * 橫向轉盤（RN-UX §6.3「時間用橫向 WheelPicker」，網頁 src/components/timer/WheelPicker.tsx 的原生版）：
 * - 一條可以左右滑的尺：中間那格最大最粗，兩邊越遠越小、越淡、往後轉（rotateY）——全部在 UI 執行緒算
 *   （useAnimatedScrollHandler＋每格 useAnimatedStyle），滑動時 JS 執行緒不用做事，60fps。
 * - 原生捲動＋snapToInterval：有慣性、停下來吸到最近的數字；滑過每一格 selection 觸感（UI 執行緒判斷，scheduleOnRN 震）。
 * - 停下來（momentum／放手）才呼叫 onChange；父層可以夾住數值，轉盤會自己滑回父層給的值。
 * - 點旁邊的數字＝捲過去選它。無障礙：整條是 adjustable（上下滑一格），讀「25 分」。
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View, type AccessibilityActionEvent, type LayoutChangeEvent } from "react-native";
import Animated, {
  interpolate,
  scrollTo,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";
import { haptics } from "@/lib/haptics";
import { palette, radii, useTheme } from "@/theme";
import { Text } from "@/ui/Text";

export const WheelPicker = memo(function WheelPicker({
  min,
  max,
  step = 1,
  value,
  onChange,
  label,
  unit = "",
  tone = "light",
  itemWidth = 56,
  height = 64,
}: {
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (v: number) => void;
  /** 給螢幕閱讀器的名稱，例：「專注時間」 */
  label: string;
  /** 例：「分」 */
  unit?: string;
  /** dark：深色底（計時畫面）；light：白色面板 */
  tone?: "dark" | "light";
  itemWidth?: number;
  height?: number;
}) {
  const { c } = useTheme();
  const values = useMemo(() => {
    const out: number[] = [];
    for (let v = min; v <= max + 1e-9; v += step) out.push(Math.round(v * 1000) / 1000);
    return out;
  }, [min, max, step]);
  const indexOf = useCallback(
    (v: number) => {
      let best = 0;
      for (let i = 0; i < values.length; i++) if (Math.abs(values[i] - v) < Math.abs(values[best] - v)) best = i;
      return best;
    },
    [values],
  );

  const [w, setW] = useState(0);
  const ref = useAnimatedRef<Animated.ScrollView>();
  const startIndex = indexOf(value);
  const x = useSharedValue(startIndex * itemWidth);
  const lastIndex = useSharedValue(startIndex);
  const count = useSharedValue(values.length);
  useEffect(() => {
    count.value = values.length;
  }, [values.length, count]);

  /** 使用者正在滑：不要被父層的值拉回去 */
  const touching = useRef(false);
  const committed = useRef(startIndex);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const commit = useCallback(
    (i: number) => {
      touching.current = false;
      const idx = Math.max(0, Math.min(values.length - 1, i));
      if (committed.current === idx) return;
      committed.current = idx;
      onChangeRef.current(values[idx]);
    },
    [values],
  );
  const begin = useCallback(() => {
    touching.current = true;
  }, []);

  const jump = useCallback(
    (i: number, animated: boolean) => {
      const to = i * itemWidth;
      scheduleOnUI(() => {
        "worklet";
        scrollTo(ref, to, 0, animated);
      });
    },
    [itemWidth, ref],
  );

  // 父層的值變了（或被夾住）：沒在滑的時候滑過去
  useEffect(() => {
    const i = indexOf(value);
    if (touching.current) return;
    if (committed.current === i && Math.round(x.value / itemWidth) === i) return;
    committed.current = i;
    lastIndex.value = i;
    if (w > 0) jump(i, true);
  }, [value, indexOf, jump, w, itemWidth, x, lastIndex]);

  const handler = useAnimatedScrollHandler({
    onScroll: (e) => {
      x.value = e.contentOffset.x;
      const i = Math.max(0, Math.min(count.value - 1, Math.round(e.contentOffset.x / itemWidth)));
      if (i !== lastIndex.value) {
        lastIndex.value = i;
        scheduleOnRN(haptics.select);
      }
    },
    onBeginDrag: () => {
      scheduleOnRN(begin);
    },
    onEndDrag: (e) => {
      // 沒有慣性的放手（Android 常見）：以目前最近的一格為準；有慣性的話 onMomentumEnd 會再算一次
      const v = e.velocity?.x ?? 0;
      if (Math.abs(v) < 0.05) scheduleOnRN(commit, Math.round(e.contentOffset.x / itemWidth));
    },
    onMomentumEnd: (e) => {
      scheduleOnRN(commit, Math.round(e.contentOffset.x / itemWidth));
    },
  });

  const onLayout = (e: LayoutChangeEvent) => {
    const nw = Math.round(e.nativeEvent.layout.width);
    if (nw !== w) setW(nw);
  };

  const pad = Math.max(0, w / 2 - itemWidth / 2);
  const dark = tone === "dark";
  const idx = indexOf(value);

  const onA11y = (e: AccessibilityActionEvent) => {
    const d = e.nativeEvent.actionName === "increment" ? 1 : e.nativeEvent.actionName === "decrement" ? -1 : 0;
    if (!d) return;
    const i = Math.max(0, Math.min(values.length - 1, idx + d));
    haptics.select();
    committed.current = i;
    jump(i, true);
    onChangeRef.current(values[i]);
  };

  return (
    <View
      onLayout={onLayout}
      style={[styles.wrap, { height, backgroundColor: dark ? "rgba(255,255,255,0.08)" : c.surfaceMuted }]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: `${value} ${unit}`.trim() }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={onA11y}
    >
      {/* 中間的選取框（不擋手指） */}
      <View pointerEvents="none" style={[styles.lens, { width: itemWidth, left: pad, top: 6, bottom: 6, backgroundColor: dark ? "rgba(255,255,255,0.14)" : c.surface }]} />
      {w > 0 && (
        <Animated.ScrollView
          ref={ref}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={itemWidth}
          decelerationRate="fast"
          onScroll={handler}
          scrollEventThrottle={16}
          contentOffset={{ x: committed.current * itemWidth, y: 0 }}
          contentContainerStyle={{ paddingHorizontal: pad, alignItems: "center" }}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          {values.map((v, i) => (
            <Cell key={v} v={v} i={i} x={x} itemWidth={itemWidth} dark={dark} onPress={() => (begin(), jump(i, true), setTimeout(() => commit(i), 0))} />
          ))}
        </Animated.ScrollView>
      )}
      {!!unit && (
        <Text variant="micro" pointerEvents="none" style={[styles.unit, { left: pad + itemWidth - 18, color: dark ? "rgba(255,255,255,0.7)" : c.textMuted }]}>
          {unit}
        </Text>
      )}
    </View>
  );
});

const Cell = memo(function Cell({
  v,
  i,
  x,
  itemWidth,
  dark,
  onPress,
}: {
  v: number;
  i: number;
  x: SharedValue<number>;
  itemWidth: number;
  dark: boolean;
  onPress: () => void;
}) {
  const { c } = useTheme();
  const center = i * itemWidth;
  const style = useAnimatedStyle(() => {
    const d = Math.min(3, Math.abs(x.value - center) / itemWidth);
    return {
      opacity: interpolate(d, [0, 1, 3], [1, 0.55, 0.18]),
      transform: [{ perspective: 400 }, { rotateY: `${interpolate(x.value - center, [-3 * itemWidth, 0, 3 * itemWidth], [50, 0, -50])}deg` }, { scale: interpolate(d, [0, 1, 3], [1, 0.78, 0.6]) }],
    };
  });
  return (
    <Animated.View style={[{ width: itemWidth, alignItems: "center", justifyContent: "center" }, style]}>
      <Text
        tabular
        onPress={onPress}
        suppressHighlighting
        style={{ fontSize: 26, lineHeight: 32, fontWeight: "800", color: dark ? palette.white : c.text, paddingHorizontal: 6 }}
      >
        {v}
      </Text>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrap: { borderRadius: radii.lg, overflow: "hidden", justifyContent: "center" },
  lens: { position: "absolute", borderRadius: radii.md },
  unit: { position: "absolute", bottom: 10 },
});
