import { useLocalSearchParams } from "expo-router";
import { JoinScreen } from "@/features/room/join/JoinScreen";

/**
 * 加入旅程（RN-UX §6.7；modal）。
 * - app.paipai.social://join?code=ABC123、https://oar-hazel.vercel.app/join?code=ABC123 → 自動填好並送出
 * - /join?room=<id>：公開房間預覽＋申請加入
 */
export default function JoinRoute() {
  const { code, room } = useLocalSearchParams<{ code?: string; room?: string }>();
  return <JoinScreen initialCode={code} publicRoomId={room} />;
}
