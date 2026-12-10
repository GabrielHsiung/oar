import { localizeError } from "@/i18n";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { radii, shadow, useTheme } from "@/theme";
import { Text } from "./Text";

/**
 * 頂部膠囊提示（docs/RN-UX.md §4）：安全區下 8pt，淡入＋下移，2.4 秒自動收。
 * 不擋點擊（pointerEvents none）。用法：const toast = useToast(); toast("分享出去了 ✨")
 */
const ToastContext = createContext<(text: string) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [msg, setMsg] = useState<{ id: number; text: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);

  const show = useCallback((text: string) => {
    if (timer.current) clearTimeout(timer.current);
    seq.current += 1;
    // 伺服器／core 的錯誤訊息是中文：顯示前換成現在的語言（src/i18n/errors.ts）
    setMsg({ id: seq.current, text: localizeError(text) });
    timer.current = setTimeout(() => setMsg(null), 2400);
  }, []);

  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 8, alignItems: "center" }]}>
        {msg && (
          <Animated.View
            key={msg.id}
            entering={FadeInUp.duration(160).withInitialValues({ transform: [{ translateY: -8 }] })}
            exiting={FadeOutUp.duration(120)}
            style={[styles.pill, { backgroundColor: c.surface }, shadow("float", c.shadow)]}
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
          >
            <Text variant="callout" style={{ fontWeight: "700" }}>
              {msg.text}
            </Text>
          </Animated.View>
        )}
      </View>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

const styles = StyleSheet.create({
  pill: { paddingHorizontal: 18, paddingVertical: 11, borderRadius: radii.pill, maxWidth: "88%" },
});
