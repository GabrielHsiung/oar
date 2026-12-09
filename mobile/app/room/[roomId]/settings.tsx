import { useLocalSearchParams } from "expo-router";
import { RoomSettingsScreen } from "@/features/room/settings/RoomSettingsScreen";

export default function RoomSettingsRoute() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  return <RoomSettingsScreen roomId={roomId} />;
}
