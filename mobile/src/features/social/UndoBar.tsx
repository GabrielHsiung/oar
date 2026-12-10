import { memo, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, FadeInDown, FadeOutDown, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { palette, radii, shadow, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { undoDelete, usePendingDelete, UNDO_MS } from "./pendingDelete";
import { useLocale, useT } from "@/i18n";

/**
 * 底部「刪掉了・復原」膠囊（5 秒）：細細的進度條倒數；按復原＝貼文回來、什麼都沒寫入。
 * 放在畫面最上層（feed、限時動態）；沒有待刪的東西時不渲染。
 */
export const UndoBar = memo(function UndoBar({ bottom = 0 }: { bottom?: number }) {
  useLocale();
  const job = usePendingDelete();
  const insets = useSafeAreaInsets();
  if (!job) return null;
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { justifyContent: "flex-end", alignItems: "center", paddingBottom: insets.bottom + 16 + bottom }]}>
      <UndoPill key={job.id} label={job.label} until={job.until} />
    </View>
  );
});

function UndoPill({ label, until }: { label: string; until: number }) {
  const { tr } = useT();
  const { c } = useTheme();
  const left = useSharedValue(Math.max(0, Math.min(1, (until - Date.now()) / UNDO_MS)));
  useEffect(() => {
    left.value = withTiming(0, { duration: Math.max(0, until - Date.now()), easing: Easing.linear });
  }, [left, until]);
  const bar = useAnimatedStyle(() => ({ transform: [{ scaleX: left.value }] }));

  return (
    <Animated.View
      entering={FadeInDown.duration(dur.fast).withInitialValues({ transform: [{ translateY: 8 }] })}
      exiting={FadeOutDown.duration(120)}
      style={[styles.pill, { backgroundColor: palette.ink900 }, shadow("float", c.shadow)]}
      accessibilityLiveRegion="polite"
    >
      <Text variant="callout" style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <PressableScale haptic="light" onPress={undoDelete} hitSlop={10} accessibilityLabel={tr("social.undo")} style={styles.undo}>
        <Text variant="callout" style={{ color: palette.sun400, fontWeight: "800" }}>
          {tr("social.undo")}
        </Text>
      </PressableScale>
      <View style={styles.track} pointerEvents="none">
        <Animated.View style={[styles.fill, bar]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingLeft: 18,
    paddingRight: 8,
    height: 48,
    borderRadius: radii.pill,
    overflow: "hidden",
    maxWidth: "90%",
  },
  label: { color: palette.white, fontWeight: "600", flexShrink: 1 },
  undo: { paddingHorizontal: 12, height: 36, justifyContent: "center", borderRadius: radii.pill, backgroundColor: "rgba(255,255,255,0.1)" },
  track: { position: "absolute", left: 0, right: 0, bottom: 0, height: 2.5 },
  fill: { flex: 1, backgroundColor: palette.sun400, transformOrigin: "left" },
});
