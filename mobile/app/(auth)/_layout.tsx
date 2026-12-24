import { Stack } from "expo-router";
import { PUSH_ANIMATION, screenLayout } from "@/features/nav/screenLayout";
import { useTheme } from "@/theme";

export const unstable_settings = { initialRouteName: "login" };

export default function AuthLayout() {
  const { c } = useTheme();
  return <Stack screenLayout={screenLayout} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: PUSH_ANIMATION }} />;
}
