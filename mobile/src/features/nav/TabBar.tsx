import { memo, useEffect } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { Camera, Compass, House, Sailboat } from "lucide-react-native";
import { getProfile } from "@paipai/core/selectors";
import { useData } from "@/data/store";
import { unseenFeedCount } from "@/features/feed/seen";
import { palette, shadow, useTheme } from "@/theme";
import { spring } from "@/theme/motion";
import { Avatar } from "@/ui/Avatar";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";
import { emitTabReselect } from "./tabReselect";

export const TAB_BAR_HEIGHT = 60;

/**
 * 底部導覽（2026-12-10 改版）：動態｜旅程｜（拍照）｜探索｜我。
 * - 貼齊螢幕底部的實心列（不再是浮起來的圓角卡片），上緣一條細線；每格 icon＋字，觸控 ≥ 48pt。
 * - 中間的拍照：不在相機頁時是凸起的天空藍圓鈕（邀請你去拍）；在相機頁時收回列裡變成一般的「選中」格，
 *   不會和相機頁自己的快門疊成兩顆大圓鈕。
 * - 動態有新照片：小紅點。
 * 點了立刻切換（分頁沒有轉場動畫）。
 */
export const TabBar = memo(function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const me = useData((s) => (s.state ? getProfile(s.state, s.state.currentUserId) : null));
  const unseen = useData((s) => (s.state ? Math.min(99, unseenFeedCount(s.state)) : 0));
  const current = state.routes[state.index]?.name;

  const go = (name: string) => {
    const route = state.routes.find((r) => r.name === name);
    if (!route) return;
    if (current !== name) navigateToTab(route.key);
    else emitTabReselect(name);
  };

  const icon = (name: string) => (current === name ? c.primaryPressed : c.textMuted);

  return (
    <View style={[styles.wrap, { paddingBottom: insets.bottom, borderTopColor: c.line }]}>
      {Platform.OS === "ios" ? <BlurView intensity={40} tint="light" style={StyleSheet.absoluteFill} /> : null}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: Platform.OS === "ios" ? c.navBg : c.surface }]} />
      <View style={styles.row} accessibilityRole="tablist">
        <TabItem testID="tab-feed" label={tr("nav.feed")} active={current === "feed"} onPress={() => go("feed")} dot={unseen > 0 && current !== "feed"}>
          <House size={24} strokeWidth={2.2} color={icon("feed")} />
        </TabItem>
        <TabItem testID="tab-rooms" label={tr("common.journeys")} active={current === "rooms"} onPress={() => go("rooms")}>
          <Sailboat size={24} strokeWidth={2.2} color={icon("rooms")} />
        </TabItem>
        <CameraTab active={current === "index"} onPress={() => go("index")} />
        <TabItem testID="tab-explore" label={tr("nav.explore")} active={current === "explore"} onPress={() => go("explore")}>
          <Compass size={24} strokeWidth={2.2} color={icon("explore")} />
        </TabItem>
        <TabItem testID="tab-me" label={tr("common.me")} active={current === "me"} onPress={() => go("me")}>
          <Avatar profile={me} size={26} ring={current === "me" ? c.primary : "transparent"} />
        </TabItem>
      </View>
    </View>
  );
});

/** 中間的拍照：離開相機頁時凸起成圓鈕，回到相機頁時收回列裡 */
function CameraTab({ active, onPress }: { active: boolean; onPress: () => void }) {
  const { tr } = useT();
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const raised = useSharedValue(active ? 0 : 1);
  useEffect(() => {
    raised.value = reduce ? withTiming(active ? 0 : 1, { duration: 120 }) : withSpring(active ? 0 : 1, spring.snappy);
  }, [active, reduce, raised]);
  const bubble = useAnimatedStyle(() => ({
    opacity: raised.value,
    transform: [{ translateY: (1 - raised.value) * 18 }, { scale: 0.6 + 0.4 * raised.value }],
  }));
  const flat = useAnimatedStyle(() => ({ opacity: 1 - raised.value }));

  return (
    <PressableScale
      onPress={onPress}
      testID="tab-camera"
      scaleTo={0.9}
      haptic="medium"
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={tr("nav.shutterTakeAPhoto")}
      style={styles.item}
    >
      {/* 在相機頁：一般的選中格 */}
      <Animated.View style={[styles.flat, flat]} pointerEvents="none">
        <Camera size={24} strokeWidth={2.4} color={c.primaryPressed} />
        <Text variant="micro" style={[styles.label, { color: c.primaryPressed, fontWeight: "800" }]}>
          {tr("nav.camera")}
        </Text>
      </Animated.View>
      {/* 其他頁：凸起的圓鈕 */}
      <Animated.View style={[styles.shutter, { borderColor: c.bg }, shadow("float", palette.sea500), bubble]} pointerEvents="none">
        <LinearGradient
          colors={[palette.sea400, palette.sea500, palette.sea600]}
          locations={[0, 0.55, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: 32 }]}
        />
        <Camera size={27} strokeWidth={2.2} color="#fff" />
      </Animated.View>
    </PressableScale>
  );
}

function TabItem({ label, active, onPress, children, testID, dot }: { label: string; active: boolean; onPress: () => void; children: React.ReactNode; testID?: string; dot?: boolean }) {
  const { tr } = useT();
  const { c } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      testID={testID}
      haptic="select"
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={dot ? tr("nav.labelNew", { label }) : label}
      style={styles.item}
    >
      <View>
        {children}
        {dot && <View style={[styles.dot, { borderColor: c.surface }]} />}
      </View>
      <Text variant="micro" style={[styles.label, { color: active ? c.primaryPressed : c.textMuted, fontWeight: active ? "800" : "600" }]}>
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, bottom: 0, borderTopWidth: StyleSheet.hairlineWidth },
  row: { height: TAB_BAR_HEIGHT, flexDirection: "row", alignItems: "center", paddingHorizontal: 6 },
  item: { flex: 1, height: TAB_BAR_HEIGHT, alignItems: "center", justifyContent: "center", gap: 3 },
  label: { fontSize: 11, lineHeight: 14 },
  flat: { position: "absolute", alignItems: "center", justifyContent: "center", gap: 3 },
  shutter: {
    width: 62,
    height: 62,
    marginTop: -30,
    borderRadius: 32,
    borderWidth: 4,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  dot: { position: "absolute", top: -2, right: -4, width: 11, height: 11, borderRadius: 6, backgroundColor: palette.coral400, borderWidth: 2 },
});
