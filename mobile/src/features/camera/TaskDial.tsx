import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, {
  interpolate,
  interpolateColor,
  scrollTo,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";
import { Check, Lock } from "lucide-react-native";
import { palette, radii, useTheme } from "@/theme";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { feel } from "./feel";
import { shortTitle } from "./destination";
import { useLocale, useT } from "@/i18n";

export interface DialItem {
  /** null＝只分享 */
  taskId: string | null;
  label: string;
  done?: boolean;
}

/** 寬度用字數估（中文 ~16pt、英數 ~9pt），不用量版面 → 第一次 render 就是最終位置，不會跳 */
function itemWidth(label: string, done?: boolean) {
  let w = 0;
  for (const ch of Array.from(label)) w += /[⺀-￿]/.test(ch) ? 16.5 : 9.5;
  return Math.max(60, Math.round(w + 28 + (done ? 16 : 0)));
}

/**
 * 任務轉盤（docs/RN-UX.md §5.2）：像 iPhone 相機模式列。
 * - 橫向 ScrollView 吸附每項中心（snapToOffsets、decelerationRate fast）。
 * - 中間＝選到的（變粗變黃）；左右依距離中心 0–110pt 漸淡縮小（opacity 1→0.35、scale 1→0.86），全在 UI 執行緒算。
 * - 每吸到新的一格 selection 觸感；停下 120ms 後才回報（onSelect）。
 * - 點左右項目＝捲到它；resetKey 變了（換房間）直接跳到 selected，不做動畫。
 */
export const TaskDial = memo(function TaskDial({
  items,
  selected,
  resetKey,
  onSelect,
}: {
  items: DialItem[];
  selected: number;
  resetKey: string;
  onSelect: (index: number) => void;
}) {
  const { tr } = useT();
  const { width } = useWindowDimensions();
  const ref = useAnimatedRef<Animated.ScrollView>();
  const labels = useMemo(() => items.map((it) => shortTitle(it.label)), [items]);
  const widths = useMemo(() => items.map((it, i) => itemWidth(labels[i], it.done)), [items, labels]);
  // 每項「置中時的捲動位置」
  const offsets = useMemo(() => {
    const out: number[] = [];
    let acc = 0;
    for (let i = 0; i < widths.length; i++) {
      const center = acc + widths[i] / 2;
      out.push(center - widths[0] / 2);
      acc += widths[i];
    }
    return out;
  }, [widths]);
  const padLeft = width / 2 - (widths[0] ?? 0) / 2;
  const padRight = width / 2 - (widths[widths.length - 1] ?? 0) / 2;

  const x = useSharedValue(offsets[selected] ?? 0);
  const offsetsSV = useSharedValue(offsets);
  const lastIndex = useSharedValue(selected);
  useEffect(() => {
    offsetsSV.value = offsets;
  }, [offsets, offsetsSV]);

  // 換房間（或清單變了）：直接跳，不做動畫
  const committed = useRef(selected);
  useLayoutEffect(() => {
    committed.current = selected;
    const to = offsets[selected] ?? 0;
    lastIndex.value = selected;
    x.value = to;
    const id = requestAnimationFrame(() => ref.current?.scrollTo({ x: to, animated: false }));
    return () => cancelAnimationFrame(id);
    // 只在換房間／項目位置變了時跳；selected 由使用者捲動造成時不重跳
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, offsets.join(",")]);

  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commit = useCallback(
    (i: number) => {
      if (settle.current) clearTimeout(settle.current);
      settle.current = setTimeout(() => {
        if (committed.current === i) return;
        committed.current = i;
        onSelect(i);
      }, 120);
    },
    [onSelect],
  );
  const cancelCommit = useCallback(() => {
    if (settle.current) clearTimeout(settle.current);
  }, []);
  useEffect(() => cancelCommit, [cancelCommit]);

  const nearest = (v: number, list: number[]) => {
    "worklet";
    let best = 0;
    let d = Infinity;
    for (let i = 0; i < list.length; i++) {
      const dd = Math.abs(list[i] - v);
      if (dd < d) {
        d = dd;
        best = i;
      }
    }
    return best;
  };

  const handler = useAnimatedScrollHandler({
    onScroll: (e) => {
      x.value = e.contentOffset.x;
      const i = nearest(e.contentOffset.x, offsetsSV.value);
      if (i !== lastIndex.value) {
        lastIndex.value = i;
        scheduleOnRN(feel.select);
      }
    },
    onBeginDrag: () => {
      scheduleOnRN(cancelCommit);
    },
    onEndDrag: (e) => {
      // 沒有慣性的放手（Android 常見）：直接以目前最近的一格為準
      scheduleOnRN(commit, nearest(e.contentOffset.x, offsetsSV.value));
    },
    onMomentumBegin: () => {
      scheduleOnRN(cancelCommit);
    },
    onMomentumEnd: (e) => {
      scheduleOnRN(commit, nearest(e.contentOffset.x, offsetsSV.value));
    },
  });

  const goTo = useCallback(
    (i: number) => {
      const to = offsets[i] ?? 0;
      scheduleOnUI(() => {
        "worklet";
        scrollTo(ref, to, 0, true);
      });
      commit(i);
    },
    [offsets, ref, commit],
  );

  return (
    <Animated.ScrollView
      ref={ref}
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToOffsets={offsets}
      decelerationRate="fast"
      disableIntervalMomentum
      onScroll={handler}
      scrollEventThrottle={16}
      contentOffset={{ x: offsets[selected] ?? 0, y: 0 }}
      contentContainerStyle={{ paddingLeft: padLeft, paddingRight: padRight, alignItems: "center" }}
      accessibilityRole="adjustable"
      testID="task-dial"
      accessibilityLabel={tr("camera.chooseATask")}
    >
      {items.map((it, i) => (
        <DialCell key={it.taskId ?? "__share__"} label={labels[i]} done={it.done} width={widths[i]} offset={offsets[i]} x={x} onPress={() => goTo(i)} />
      ))}
    </Animated.ScrollView>
  );
});

const DialCell = memo(function DialCell({
  label,
  done,
  width,
  offset,
  x,
  onPress,
}: {
  label: string;
  done?: boolean;
  width: number;
  offset: number;
  x: SharedValue<number>;
  onPress: () => void;
}) {
  useLocale();
  const { c } = useTheme();
  const cell = useAnimatedStyle(() => {
    const d = Math.min(110, Math.abs(x.value - offset));
    return {
      opacity: interpolate(d, [0, 110], [1, 0.35]),
      transform: [{ scale: interpolate(d, [0, 110], [1, 0.86]) }],
    };
  });
  const text = useAnimatedStyle(() => {
    const d = Math.min(40, Math.abs(x.value - offset));
    return { color: interpolateColor(d, [0, 40], [palette.sun700, c.textMuted]) };
  });
  const pill = useAnimatedStyle(() => {
    const d = Math.min(40, Math.abs(x.value - offset));
    return { opacity: interpolate(d, [0, 40], [1, 0]) };
  });
  return (
    <PressableScale onPress={onPress} haptic={false} scaleTo={0.94} accessibilityLabel={label} style={{ width, height: 40, justifyContent: "center" }}>
      <Animated.View style={[styles.cell, cell]}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.pill, pill]} />
        <Animated.Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.label, text]}>
          {label}
        </Animated.Text>
        {done && <Check size={14} strokeWidth={3} color={palette.leaf500} style={{ marginLeft: 2 }} />}
      </Animated.View>
    </PressableScale>
  );
});

/** 計時中：轉盤換成鎖定膠囊（點了提示） */
export const LockedDial = memo(function LockedDial({ label, onPress }: { label: string; onPress: () => void }) {
  const { tr } = useT();
  const { c } = useTheme();
  return (
    <View style={styles.center}>
      <PressableScale onPress={onPress} haptic="light" accessibilityLabel={tr("camera.isOnTheMoveYou", { label })} style={[styles.locked, { backgroundColor: c.surface, borderColor: c.line }]}>
        <Lock size={14} color={palette.coral400} strokeWidth={2.6} />
        <Text variant="callout" numberOfLines={1} style={{ fontWeight: "700", maxWidth: 200 }}>
          {shortTitle(label)}
        </Text>
        <Text variant="callout" color="textMuted">
          {tr("common.onTheMove")}
        </Text>
      </PressableScale>
    </View>
  );
});

/** 沒有任何房間：轉盤換成一顆膠囊 */
export const EmptyDial = memo(function EmptyDial({ onPress }: { onPress: () => void }) {
  const { tr } = useT();
  return (
    <View style={styles.center}>
      <PressableScale onPress={onPress} haptic="light" accessibilityLabel={tr("camera.createOrJoinAJourney2")} style={[styles.locked, { backgroundColor: palette.sun100, borderColor: "transparent" }]}>
        <Text variant="callout" style={{ fontWeight: "700", color: palette.sun700 }}>
          {tr("camera.createOrJoinAJourney3")}
        </Text>
      </PressableScale>
    </View>
  );
});

const styles = StyleSheet.create({
  cell: { flexDirection: "row", alignItems: "center", justifyContent: "center", height: 34, borderRadius: radii.pill, paddingHorizontal: 8 },
  pill: { borderRadius: radii.pill, backgroundColor: palette.sun100 },
  label: { fontSize: 16, lineHeight: 21, fontWeight: "700" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  locked: { flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 14, borderRadius: radii.pill, borderWidth: StyleSheet.hairlineWidth * 2 },
});
