import { memo, useEffect, useState } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue } from "react-native-reanimated";
import { haptics } from "@/lib/haptics";
import { radii, shadow, useTheme } from "@/theme";
import { spring, springOrTiming } from "@/theme/motion";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";

/**
 * 分段控制（RN-UX §4 SegmentedTabs）：膠囊底、白色指示條 spring.snappy、切換 selection 觸感。
 * 等寬；寬度在第一次 onLayout 後才畫指示條（不會從 0 滑過來）。
 */
export const SegmentedTabs = memo(function SegmentedTabs<T extends string>({
  tabs,
  value,
  onChange,
  accent,
  badges,
  style,
}: {
  tabs: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  accent?: string;
  /** 小紅點數字（例如聊天未讀） */
  badges?: Partial<Record<T, number>>;
  style?: StyleProp<ViewStyle>;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const [w, setW] = useState(0);
  const index = Math.max(0, tabs.findIndex((t) => t.key === value));
  const seg = w > 0 ? (w - 8) / tabs.length : 0;
  const x = useSharedValue(index * seg);
  const ready = useSharedValue(0);

  useEffect(() => {
    if (!seg) return;
    if (!ready.value) {
      x.value = index * seg;
      ready.value = 1;
    } else x.value = springOrTiming(index * seg, spring.snappy, reduce);
  }, [index, seg, reduce, x, ready]);

  const indicator = useAnimatedStyle(() => ({ opacity: ready.value, width: seg, transform: [{ translateX: x.value }] }));

  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={[styles.wrap, { backgroundColor: c.surfaceMuted }, style]}
      accessibilityRole="tablist"
    >
      <Animated.View pointerEvents="none" style={[styles.indicator, { backgroundColor: c.surface }, shadow("press", c.shadow), indicator]} />
      {tabs.map((t) => {
        const on = t.key === value;
        const badge = badges?.[t.key] ?? 0;
        return (
          <Pressable
            key={t.key}
            onPress={() => {
              if (on) return;
              haptics.select();
              onChange(t.key);
            }}
            style={styles.tab}
            testID={`tab-${t.key}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={badge ? tr("room.newMessages", { label: t.label, badge }) : t.label}
            hitSlop={4}
          >
            <Text variant="callout" style={{ fontWeight: on ? "800" : "600", color: on ? (accent ?? c.text) : c.textMuted }}>
              {t.label}
            </Text>
            {badge > 0 && (
              <View style={[styles.badge, { backgroundColor: c.danger }]}>
                <Text variant="micro" style={{ color: "#fff", fontSize: 10, lineHeight: 12 }}>
                  {badge > 99 ? "99+" : badge}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}) as <T extends string>(p: {
  tabs: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  accent?: string;
  badges?: Partial<Record<T, number>>;
  style?: StyleProp<ViewStyle>;
}) => React.ReactElement;

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", height: 44, borderRadius: radii.pill, padding: 4 },
  indicator: { position: "absolute", top: 4, left: 4, bottom: 4, borderRadius: radii.pill },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 4 },
  badge: { minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 4, alignItems: "center", justifyContent: "center" },
});
