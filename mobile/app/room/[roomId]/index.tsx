import { useLocalSearchParams } from "expo-router";
import { RoomScreen, type RoomTab } from "@/features/room/RoomScreen";

const TABS: RoomTab[] = ["home", "tasks", "chat", "progress"];

/** 房間（RN-UX §6.2）。?tab=chat 直接打開聊天（加入成功「去打個招呼」） */
export default function RoomRoute() {
  const { roomId, tab } = useLocalSearchParams<{ roomId: string; tab?: string }>();
  return <RoomScreen roomId={roomId} initialTab={TABS.includes(tab as RoomTab) ? (tab as RoomTab) : undefined} />;
}
