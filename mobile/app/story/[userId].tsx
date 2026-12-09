import { useLocalSearchParams } from "expo-router";
import { StoryViewer } from "@/features/stories/StoryViewer";

/**
 * 朋友限時動態（RN-UX §2.2：presentation "transparentModal"、animation "fade"，設定在 app/_layout.tsx）。
 * /story/<userId>：從朋友列點頭像、feed 點頭像、推播「小晴剛拍了」（M3）進來。
 */
export default function StoryRoute() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  return <StoryViewer startUserId={String(userId ?? "")} />;
}
