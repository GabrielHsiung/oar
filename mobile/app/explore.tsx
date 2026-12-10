import { ExploreScreen } from "@/features/explore/ExploreScreen";

/** 公開房間（RN-UX §2.2）。深連結 /explore?room=<id> 直接打開那個房間的預覽 */
export default function ExploreRoute() {
  return <ExploreScreen />;
}
