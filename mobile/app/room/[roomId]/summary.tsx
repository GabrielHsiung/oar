import { useLocalSearchParams } from "expo-router";
import { SummaryScreen } from "@/features/summary/SummaryScreen";

/** 旅程成果（RN-UX §2.2）：數字、照片拼貼、每位夥伴、成果卡分享 */
export default function SummaryRoute() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  return <SummaryScreen roomId={roomId} />;
}
