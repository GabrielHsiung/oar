import { Stack, useLocalSearchParams } from "expo-router";
import { ReviewScreen } from "@/features/review/ReviewScreen";

/** 旅程回顧（最後感想＋故事卡）：/room/<id>/review?write=1 */
export default function ReviewRoute() {
  const { roomId, write } = useLocalSearchParams<{ roomId: string; write?: string }>();
  return (
    <>
      <Stack.Screen options={{ animation: "slide_from_bottom", gestureEnabled: true }} />
      <ReviewScreen roomId={roomId} write={write === "1"} />
    </>
  );
}
