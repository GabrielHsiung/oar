import { memo, type ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { radii, shadow, useTheme } from "@/theme";

/** 卡片：白底、大圓角、柔和的藍色陰影（網頁 shadow-card） */
export const Card = memo(function Card({ children, style, padded = true }: { children?: ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={[{ backgroundColor: c.surface, borderRadius: radii.card, padding: padded ? 18 : 0 }, shadow("card", c.shadow), style]}>{children}</View>
  );
});
