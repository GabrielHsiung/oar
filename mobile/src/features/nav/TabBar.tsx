import { memo } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { Camera, Sailboat } from "lucide-react-native";
import { getProfile } from "@paipai/core/selectors";
import { useData } from "@/data/store";
import { palette, radii, shadow, useTheme } from "@/theme";
import { Avatar } from "@/ui/Avatar";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";

export const TAB_BAR_HEIGHT = 64;

/**
 * 底部導覽：旅程｜（大大的）快門｜我（和網頁版 AppNav 同一個樣子）。
 * 點了立刻切換（分頁沒有轉場動畫）；重複點快門＝回到相機最上層。
 */
export const TabBar = memo(function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const me = useData((s) => (s.state ? getProfile(s.state, s.state.currentUserId) : null));
  const current = state.routes[state.index]?.name;

  const go = (name: string) => {
    const route = state.routes.find((r) => r.name === name);
    if (!route) return;
    if (current !== name) navigateToTab(route.key);
  };

  return (
    <View style={[styles.wrap, { paddingBottom: insets.bottom }, shadow("float", c.shadow)]}>
      {Platform.OS === "ios" ? (
        <BlurView intensity={40} tint="light" style={[StyleSheet.absoluteFill, styles.round]} />
      ) : null}
      <View style={[StyleSheet.absoluteFill, styles.round, { backgroundColor: Platform.OS === "ios" ? c.navBg : c.surface }]} />
      <View style={styles.row} accessibilityRole="tablist">
        <TabItem testID="tab-rooms" label={tr("common.journeys")} active={current === "rooms"} onPress={() => go("rooms")}>
          <Sailboat size={25} strokeWidth={2.2} color={current === "rooms" ? c.primaryPressed : c.textMuted} />
        </TabItem>

        <View style={styles.center}>
          <PressableScale
            onPress={() => go("index")}
            testID="tab-camera"
            scaleTo={0.9}
            haptic="medium"
            accessibilityRole="tab"
            accessibilityState={{ selected: current === "index" }}
            accessibilityLabel={tr("nav.shutterTakeAPhoto")}
            style={[styles.shutter, { borderColor: c.bg }, shadow("float", palette.sea500)]}
          >
            <LinearGradient
              colors={[palette.sea400, palette.sea500, palette.sea600]}
              locations={[0, 0.55, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[StyleSheet.absoluteFill, { borderRadius: 40 }]}
            />
            <Camera size={30} strokeWidth={2.2} color="#fff" />
          </PressableScale>
        </View>

        <TabItem testID="tab-me" label={tr("common.me")} active={current === "me"} onPress={() => go("me")}>
          <Avatar profile={me} size={28} ring={current === "me" ? c.primary : "transparent"} />
        </TabItem>
      </View>
    </View>
  );
});

function TabItem({ label, active, onPress, children, testID }: { label: string; active: boolean; onPress: () => void; children: React.ReactNode; testID?: string }) {
  const { c } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      testID={testID}
      haptic="select"
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      style={styles.item}
    >
      {children}
      <Text variant="micro" style={{ color: active ? c.primaryPressed : c.textMuted, fontSize: 12 }}>
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, bottom: 0 },
  round: { borderTopLeftRadius: radii.xl + 4, borderTopRightRadius: radii.xl + 4, overflow: "hidden" },
  row: { height: TAB_BAR_HEIGHT, flexDirection: "row", alignItems: "center", paddingHorizontal: 24 },
  item: { flex: 1, height: TAB_BAR_HEIGHT, alignItems: "center", justifyContent: "center", gap: 3 },
  center: { flex: 1, alignItems: "center" },
  shutter: {
    width: 76,
    height: 76,
    marginTop: -34,
    borderRadius: 40,
    borderWidth: 5,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
});
