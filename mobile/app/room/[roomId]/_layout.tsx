import { Stack } from "expo-router";
import { useTheme } from "@/theme";

/** 房間 Stack：房間（分段）→ 設定、初衷（原生 push，右滑返回） */
export default function RoomLayout() {
  const { c } = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: "slide_from_right" }} />;
}
