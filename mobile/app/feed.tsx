import { FeedScreen } from "@/features/feed/FeedScreen";

/**
 * 大家的瞬間（RN-UX §5.5）。從相機的「大家的瞬間」把手上滑／點一下進來：
 * router.push("/feed")。轉場（slide_from_bottom、垂直手勢關閉）設定在 app/_layout.tsx。
 */
export default function FeedRoute() {
  return <FeedScreen />;
}
