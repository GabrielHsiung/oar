import { useLocalSearchParams } from "expo-router";
import { MissionScreen } from "@/features/room/MissionScreen";

export default function MissionRoute() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  return <MissionScreen roomId={roomId} />;
}
