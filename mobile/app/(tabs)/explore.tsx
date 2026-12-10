import { ExploreScreen } from "@/features/explore/ExploreScreen";

/** 探索（底部分頁）：公開房間、找新夥伴。深連結 /explore?room=<id> 直接打開那個房間的預覽 */
export default function ExploreTab() {
  return <ExploreScreen inTab />;
}
