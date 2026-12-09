import { type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { space, useTheme } from "@/theme";

/**
 * 頁面外框：背景色＋安全區（瀏海、動態島、手勢列）。
 * - edges：要避開哪幾邊（分頁內的頁面底部由 TabBar 處理，所以預設只避開上方）
 * - padded：左右留 20
 */
export function Screen({
  children,
  edges = ["top"],
  padded = false,
  style,
  statusBar = "dark",
}: {
  children?: ReactNode;
  edges?: ("top" | "bottom")[];
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
  statusBar?: "dark" | "light";
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.root,
        { backgroundColor: c.bg },
        edges.includes("top") && { paddingTop: insets.top },
        edges.includes("bottom") && { paddingBottom: insets.bottom },
        padded && { paddingHorizontal: space.page },
        style,
      ]}
    >
      <StatusBar style={statusBar} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
