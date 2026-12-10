import { useLocalSearchParams } from "expo-router";
import { FeedScreen } from "@/features/feed/FeedScreen";

/**
 * 動態（底部分頁第一格）。從房間「看全部 ›」或推播進來：/feed?room=<id>（先篩選那個房間）。
 * 分頁切換用 router.navigate／dismissTo（不要 push，免得疊一層新的分頁）。
 */
export default function FeedTab() {
  const { room } = useLocalSearchParams<{ room?: string }>();
  return <FeedScreen initialRoomId={room ?? null} />;
}
