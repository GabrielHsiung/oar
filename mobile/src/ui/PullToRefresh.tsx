/**
 * 下拉重整（RN-UX §5.9）：小海豹從上面探出頭，拉過門檻有 Light 觸感，放開就重讀；讀完彈回去。
 *
 *   <PullToRefresh onRefresh={refresh}>
 *     {(scroll) => <FlashList {...scroll} data={…} renderItem={…} />}
 *   </PullToRefresh>
 *
 * 做法（兩個平台都跟手、都在 UI 執行緒動）：
 * - iOS：用原生回彈（contentOffset < 0）當作拉動距離；放開時超過門檻就重整，外層往下讓出位置給海豹。
 * - Android：沒有回彈 → 在頂端往下拉時由 Gesture Handler 的 Pan 接手（manualActivation：只有捲到最上面、
 *   而且往下拉才啟動，其他時候完全不干擾原生捲動），外層跟著手指往下（阻尼）。
 * 捲動事件只把位置寫進 shared value（不在 JS 跑動畫）。
 */
import { useCallback, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { Platform, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { haptics } from "@/lib/haptics";
import { dur, spring } from "@/theme/motion";
import { Mascot } from "./Mascot";

const THRESHOLD = 76;
const HOLD = 64;
const MIN_SHOW_MS = 650;

export interface PullScrollProps {
  onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onScrollEndDrag: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  scrollEventThrottle: number;
  overScrollMode: "never" | "auto";
}

export function PullToRefresh({
  onRefresh,
  children,
  topInset = 0,
  onScroll: userOnScroll,
  triggerRef,
}: {
  onRefresh: () => Promise<unknown> | void;
  children: (scroll: PullScrollProps) => ReactNode;
  /** 海豹出現的位置往下多少（上面有固定頂列時） */
  topInset?: number;
  /** 想自己也收到捲動事件 */
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** 給頁面用程式觸發重整（海豹照樣出現），例如再點一次分頁鈕 */
  triggerRef?: MutableRefObject<(() => void) | null>;
}) {
  const reduce = useReducedMotion();
  const ios = Platform.OS === "ios";
  const scrollY = useSharedValue(0);
  /** 拉了多遠（iOS＝原生回彈距離；Android＝手勢距離） */
  const pull = useSharedValue(0);
  /** 外層往下讓位（Android 跟手；兩個平台重整中都停在 HOLD） */
  const shift = useSharedValue(0);
  const [refreshing, setRefreshing] = useState(false);
  const busy = useRef(false);
  const busySV = useSharedValue(0);
  const armed = useRef(false);

  const run = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    busySV.value = 1;
    setRefreshing(true);
    const started = Date.now();
    try {
      await onRefresh();
    } catch {
      /* 失敗時畫面照舊（頁面自己會顯示離線條） */
    }
    const wait = Math.max(0, MIN_SHOW_MS - (Date.now() - started));
    setTimeout(() => {
      shift.value = reduce ? withTiming(0, { duration: dur.fast }) : withSpring(0, spring.gentle);
      pull.value = 0;
      busy.current = false;
      busySV.value = 0;
      setRefreshing(false);
    }, wait);
  }, [onRefresh, reduce, shift, pull, busySV]);

  const startRefresh = useCallback(() => {
    shift.value = reduce ? withTiming(HOLD, { duration: dur.fast }) : withSpring(HOLD, spring.gentle);
    void run();
  }, [run, shift, reduce]);

  if (triggerRef) triggerRef.current = startRefresh;

  const crossed = useCallback(() => haptics.light(), []);

  /* iOS：讀原生回彈 */
  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y;
      scrollY.value = y;
      if (ios && !busy.current) {
        const d = Math.max(0, -y);
        pull.value = d;
        if (d > THRESHOLD && !armed.current) {
          armed.current = true;
          haptics.light();
        } else if (d < THRESHOLD * 0.6) armed.current = false;
      }
      userOnScroll?.(e);
    },
    [ios, pull, scrollY, userOnScroll],
  );

  const onScrollEndDrag = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!ios || busy.current) return;
      if (-e.nativeEvent.contentOffset.y > THRESHOLD) startRefresh();
      armed.current = false;
    },
    [ios, startRefresh],
  );

  /* Android：在頂端往下拉時接手 */
  const startY = useSharedValue(0);
  const armedSV = useSharedValue(0);
  const gesture = useMemo(() => {
    if (ios) return null;
    return Gesture.Pan()
      .manualActivation(true)
      .onTouchesDown((e) => {
        "worklet";
        startY.value = e.changedTouches[0]?.absoluteY ?? 0;
      })
      .onTouchesMove((e, mgr) => {
        "worklet";
        const t = e.changedTouches[0];
        if (!t) return;
        const dy = t.absoluteY - startY.value;
        if (busySV.value === 1 || scrollY.value > 1 || dy < -6) mgr.fail();
        else if (dy > 8) mgr.activate();
      })
      .onUpdate((e) => {
        "worklet";
        // 阻尼：越拉越重
        const d = Math.max(0, e.translationY);
        const damped = d < THRESHOLD ? d * 0.62 : THRESHOLD * 0.62 + (d - THRESHOLD) * 0.3;
        pull.value = damped / 0.62;
        shift.value = damped;
        if (pull.value > THRESHOLD && armedSV.value === 0) {
          armedSV.value = 1;
          scheduleOnRN(crossed);
        } else if (pull.value < THRESHOLD * 0.6) armedSV.value = 0;
      })
      .onEnd(() => {
        "worklet";
        armedSV.value = 0;
        if (pull.value > THRESHOLD) {
          scheduleOnRN(startRefresh);
        } else {
          shift.value = withSpring(0, spring.gentle);
          pull.value = 0;
        }
      });
    // shared values 與 startRefresh／crossed 都是穩定的
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ios, startRefresh]);

  const listStyle = useAnimatedStyle(() => ({ transform: [{ translateY: shift.value }] }));
  const indicator = useAnimatedStyle(() => {
    const p = Math.min(1, pull.value / THRESHOLD);
    const shown = Math.max(p, shift.value / HOLD);
    return {
      opacity: interpolate(shown, [0, 0.35, 1], [0, 0.6, 1], "clamp"),
      transform: [{ translateY: interpolate(shown, [0, 1], [-18, 0], "clamp") }, { scale: interpolate(p, [0, 1], [0.7, 1], "clamp") }, { rotate: `${interpolate(p, [0, 1], [-20, 0], "clamp")}deg` }],
    };
  });

  const scroll: PullScrollProps = { onScroll, onScrollEndDrag, scrollEventThrottle: 16, overScrollMode: ios ? "auto" : "never" };

  return (
    <View style={styles.root}>
      <Animated.View pointerEvents="none" style={[styles.indicator, { top: topInset + 4 }, indicator]}>
        <Mascot mood={refreshing ? "wave" : "happy"} size={48} />
      </Animated.View>
      {gesture ? (
        <GestureDetector gesture={gesture}>
          <Animated.View style={[styles.root, listStyle]} collapsable={false}>
            {children(scroll)}
          </Animated.View>
        </GestureDetector>
      ) : (
        <Animated.View style={[styles.root, listStyle]}>{children(scroll)}</Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  indicator: { position: "absolute", left: 0, right: 0, height: HOLD - 8, alignItems: "center", justifyContent: "center" },
});
