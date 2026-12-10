import { memo } from "react";
import { View } from "react-native";
import { Button } from "@/ui/Button";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";

/**
 * 抵達時不到 1 分鐘（docs/RN-UX.md §5.1）：先問。預設「繼續計時」；「取消這次出發」不留紀錄。
 * （core 的 finishTimer 不到 60 秒會直接刪掉計時，所以一定要先問、不能直接呼叫。）
 */
export const ConfirmShortSheet = memo(function ConfirmShortSheet({
  open,
  onKeep,
  onCancelTimer,
}: {
  open: boolean;
  onKeep: () => void;
  onCancelTimer: () => void;
}) {
  const { tr } = useT();
  return (
    <Sheet open={open} onClose={onKeep}>
      <Text variant="headline" style={{ marginBottom: 6 }}>
        {tr("camera.lessThanAMinuteSince")}
      </Text>
      <Text variant="callout" color="textMuted" style={{ marginBottom: 18 }}>
        {tr("camera.timersUnderAMinuteArent")}
      </Text>
      <View style={{ gap: 10 }}>
        <Button title={tr("common.keepTiming")} onPress={onKeep} />
        <Button title={tr("camera.cancelThisTrip")} variant="secondary" onPress={onCancelTimer} />
      </View>
    </Sheet>
  );
});
