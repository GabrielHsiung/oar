import { memo } from "react";
import { Text as RNText, type TextProps, type TextStyle } from "react-native";
import { type as typeScale, useTheme, type ColorScheme, type TypeVariant } from "@/theme";

export interface AppTextProps extends TextProps {
  variant?: TypeVariant;
  /** 語意色名稱（預設 text） */
  color?: keyof ColorScheme;
  align?: TextStyle["textAlign"];
  /** 數字等寬（計時、計數） */
  tabular?: boolean;
}

/** 文字：只用 token 的字級與語意色 */
export const Text = memo(function Text({ variant = "body", color = "text", align, tabular, style, ...rest }: AppTextProps) {
  const { c } = useTheme();
  return (
    <RNText
      maxFontSizeMultiplier={1.4}
      {...rest}
      style={[
        typeScale[variant],
        { color: c[color], textAlign: align },
        tabular && { fontVariant: ["tabular-nums"] },
        style,
      ]}
    />
  );
});
