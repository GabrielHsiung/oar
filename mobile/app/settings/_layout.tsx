import { Stack } from "expo-router";
import { PUSH_ANIMATION, screenLayout } from "@/features/nav/screenLayout";
import { useTheme } from "@/theme";

/**
 * 設定子頁（docs/RN-UX.md §6.8）：一律原生 push、右滑返回；頂列由每頁的 SettingsPage 自己畫
 * （大標題捲動收合成小標題），所以這裡不顯示系統 header。
 */
export default function SettingsLayout() {
  const { c } = useTheme();
  return (
    <Stack
      screenLayout={screenLayout}
      screenOptions={{
        headerShown: false,
        animation: PUSH_ANIMATION,
        gestureEnabled: true,
        fullScreenGestureEnabled: true,
        contentStyle: { backgroundColor: c.bg },
      }}
    >
      {/* 再看一次介紹：左右滑是換頁，不能同時是「右滑返回」 */}
      <Stack.Screen name="intro" options={{ gestureEnabled: false, fullScreenGestureEnabled: false, animation: "slide_from_bottom" }} />
    </Stack>
  );
}
