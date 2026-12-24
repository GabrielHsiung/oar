import { Stack, useLocalSearchParams } from "expo-router";
import { RecapScreen } from "@/features/recap/RecapScreen";

/** 我的一週／一個月回顧（故事卡）：/recap?period=week|month&offset=0 */
export default function RecapRoute() {
  const { period, offset } = useLocalSearchParams<{ period?: string; offset?: string }>();
  return (
    <>
      <Stack.Screen options={{ animation: "slide_from_bottom", gestureEnabled: true }} />
      <RecapScreen period={period === "month" ? "month" : "week"} offset={Math.max(0, Math.min(24, Number(offset) || 0))} />
    </>
  );
}
