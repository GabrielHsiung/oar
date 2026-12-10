import { memo, type ReactNode } from "react";
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { palette, radii, shadow, useTheme } from "@/theme";
import { PressableScale } from "./PressableScale";
import { Text } from "./Text";

export type ButtonVariant = "primary" | "sun" | "secondary" | "ghost" | "danger";

export interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  /** 左邊的圖示（lucide-react-native 元件） */
  icon?: ReactNode;
  busy?: boolean;
  disabled?: boolean;
  size?: "lg" | "md";
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * 大按鈕：按下縮小＋震動。primary＝天空藍漸層（和網頁 bg-snap 同一組），sun＝陽光黃。
 * busy 時顯示小轉圈但寬度不變（不跳版）。
 */
export const Button = memo(function Button({ title, onPress, variant = "primary", icon, busy, disabled, size = "lg", style, accessibilityLabel, testID }: ButtonProps) {
  const { c } = useTheme();
  const h = size === "lg" ? 56 : 46;
  const fg =
    variant === "primary" || variant === "danger" ? c.onPrimary : variant === "sun" ? palette.ink900 : variant === "ghost" ? c.primary : c.text;
  const bg = variant === "secondary" ? c.surface : variant === "ghost" ? "transparent" : variant === "danger" ? c.danger : variant === "sun" ? c.accent : c.primary;

  return (
    <PressableScale
      onPress={busy ? undefined : onPress}
      disabled={disabled}
      testID={testID}
      haptic={variant === "ghost" ? "select" : "light"}
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      style={[
        styles.base,
        { height: h, borderRadius: size === "lg" ? radii.lg : radii.md, backgroundColor: bg },
        variant === "secondary" && { borderWidth: StyleSheet.hairlineWidth * 2, borderColor: c.line },
        (variant === "primary" || variant === "sun") && shadow("card", variant === "sun" ? palette.sun700 : palette.sea600),
        style,
      ]}
    >
      {variant === "primary" && (
        <LinearGradient
          colors={[palette.sea400, palette.sea500, palette.sea600]}
          locations={[0, 0.55, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: size === "lg" ? radii.lg : radii.md }]}
        />
      )}
      <View style={styles.row}>
        {busy ? <ActivityIndicator color={fg} /> : icon}
        <Text variant="bodyStrong" style={{ color: fg, fontSize: size === "lg" ? 17 : 15 }}>
          {title}
        </Text>
      </View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  base: { alignItems: "center", justifyContent: "center", paddingHorizontal: 20, overflow: "visible" },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
});
