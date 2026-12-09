import { memo, useState } from "react";
import { StyleSheet, View } from "react-native";
import type { FeedPost } from "@paipai/core/selectors";
import { haptics } from "@/lib/haptics";
import { Button } from "@/ui/Button";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { useSocialStore } from "./bridge";
import { scheduleDelete } from "./pendingDelete";

/**
 * 自己照片的「⋯」→ 刪除這張（RN-UX §5.5 ConfirmSheet）。
 * 計時紀錄要寫清楚：「刪掉後，這次的紀錄和進度也會一起消失喔」。
 * 確認後貼文馬上消失，底部出現「刪掉了・復原」5 秒（UndoBar）；5 秒後才真的刪。
 */
export const OwnPostSheet = memo(function OwnPostSheet({ post, onClose }: { post: FeedPost | null; onClose: () => void }) {
  const { actions } = useSocialStore();
  const toast = useToast();
  const [last, setLast] = useState<FeedPost | null>(post);
  if (post && post !== last) setLast(post);
  const p = post ?? last;
  const isRecord = p?.kind === "record";
  const timed = isRecord && p?.minutes != null;

  const remove = () => {
    if (!p) return;
    const target = p;
    onClose();
    haptics.medium();
    scheduleDelete({
      id: target.id,
      label: "刪掉了",
      commit: () => (target.kind === "record" ? actions.deleteRecord(target.id) : actions.deleteJournal(target.id)),
      onError: (e) => toast(e),
    });
  };

  return (
    <Sheet open={!!post} onClose={onClose}>
      <Text variant="headline" style={{ marginTop: 4 }}>
        刪除這張？
      </Text>
      <Text variant="callout" color="textMuted" style={{ marginTop: 6 }}>
        {timed ? "刪掉後，這次的紀錄和進度也會一起消失喔" : isRecord ? "刪掉後，這筆紀錄也會一起消失喔" : "刪掉之後大家都看不到了。"}
      </Text>
      <Text variant="caption" color="textFaint" style={{ marginTop: 4 }}>
        5 秒內可以復原。
      </Text>
      <View style={styles.row}>
        <Button title="先不要" variant="secondary" style={{ flex: 1 }} onPress={onClose} />
        <Button title="刪除" variant="danger" style={{ flex: 1 }} onPress={remove} />
      </View>
    </Sheet>
  );
});

const styles = StyleSheet.create({ row: { flexDirection: "row", gap: 10, marginTop: 18 } });
