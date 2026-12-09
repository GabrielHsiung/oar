import { useLocalSearchParams } from "expo-router";
import { JoinScreen } from "@/features/room/join/JoinScreen";

/** 深連結 app.paipai.social://join/ABC123（與 /join?code= 同一個畫面） */
export default function JoinCodeRoute() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return <JoinScreen initialCode={code} />;
}
