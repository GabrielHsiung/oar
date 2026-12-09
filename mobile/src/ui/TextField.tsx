import { forwardRef, useState, type ReactNode } from "react";
import { StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from "react-native";
import { radii, useTheme } from "@/theme";

/** 輸入框：大圓角、左邊圖示、聚焦時藍框、錯誤時珊瑚框 */
export const TextField = forwardRef<TextInputInstance, TextInputProps & { icon?: ReactNode; invalid?: boolean }>(function TextField(
  { icon, invalid, style, onFocus, onBlur, ...rest },
  ref,
) {
  const { c } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={[
        styles.box,
        { backgroundColor: c.surface, borderColor: invalid ? c.danger : focused ? c.primary : c.line },
      ]}
    >
      {icon}
      <TextInput
        ref={ref}
        placeholderTextColor={c.textFaint}
        selectionColor={c.primary}
        cursorColor={c.primary}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[styles.input, { color: c.text }, style]}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  box: { flexDirection: "row", alignItems: "center", gap: 10, height: 56, borderRadius: radii.lg, borderWidth: 1.5, paddingHorizontal: 16 },
  input: { flex: 1, fontSize: 17, height: "100%", paddingVertical: 0 },
});
