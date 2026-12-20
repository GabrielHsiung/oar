import { memo, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { router, type Href } from "expo-router";
import Animated, { Extrapolation, interpolate, useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft } from "lucide-react-native";
import { radii, shadow, useTheme } from "@/theme";
import { PressableScale } from "./PressableScale";
import { Text } from "./Text";
import { useT } from "@/i18n";

export const PAGE_HEADER_H = 56;

/**
 * Push 頁的頂列（探索、小測驗、旅程成果）：左邊圓形返回鈕；捲動超過 threshold 後淡入底色、細線與置中小標題
 * （大標題在內容裡，捲上去時由這個小標題接手）。全部在 UI 執行緒跟著捲動算。
 * 沒有上一頁（深連結直接打開）時返回＝fallback。
 */
export const PageHeader = memo(function PageHeader({
  title,
  y,
  right,
  fallback = "/rooms",
  threshold = 40,
  tone = "default",
  back: showBack = true,
}: {
  title: string;
  /** 捲動位置（useAnimatedScrollHandler 寫進去） */
  y: SharedValue<number>;
  right?: ReactNode;
  fallback?: string;
  threshold?: number;
  /** onImage：頂部是封面照片時，返回鈕用半透明白底 */
  tone?: "default" | "onImage";
  /** 分頁的根頁（沒有上一頁）不顯示返回鈕 */
  back?: boolean;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const bar = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [threshold - 24, threshold], [0, 1], Extrapolation.CLAMP) }));
  const small = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [threshold - 8, threshold + 12], [0, 1], Extrapolation.CLAMP) }));
  const back = () => (router.canGoBack() ? router.back() : router.replace(fallback as Href));
  return (
    <View style={[styles.header, { paddingTop: insets.top, height: insets.top + PAGE_HEADER_H }]} pointerEvents="box-none">
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.bg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line }, bar]} />
      <View style={styles.row} pointerEvents="box-none">
        {showBack ? (
        <PressableScale
          onPress={back}
          haptic="select"
          hitSlop={8}
          testID="page-back"
          accessibilityLabel={tr("common.back")}
          style={[styles.back, { backgroundColor: tone === "onImage" ? "rgba(255,255,255,0.9)" : c.surface }, shadow("press", c.shadow)]}
        >
          <ChevronLeft size={24} color={c.text} strokeWidth={2.4} />
        </PressableScale>
        ) : (
          <View style={styles.back} />
        )}
        <Animated.View style={[styles.title, small]} pointerEvents="none">
          <Text variant="bodyStrong" numberOfLines={1}>
            {title}
          </Text>
        </Animated.View>
        <View style={styles.right}>{right}</View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  header: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 10 },
  row: { height: PAGE_HEADER_H, flexDirection: "row", alignItems: "center", paddingHorizontal: 14, gap: 10 },
  back: { width: 40, height: 40, borderRadius: radii.pill, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, alignItems: "center" },
  right: { minWidth: 40, alignItems: "flex-end" },
});
