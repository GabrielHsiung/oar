import { View } from "react-native";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";

/**
 * 系統詢問之前，先用自己的話問一次（拍完第一張照片後）：
 * 按「開啟通知」才跳系統的權限詢問；「之後再說」不跳（系統詢問只有一次機會，留到使用者想要的時候）。
 */
export function PushAskSheet({ open, onAccept, onLater }: { open: boolean; onAccept: () => void; onLater: () => void }) {
  const { tr } = useT();
  return (
    <Sheet open={open} onClose={onLater}>
      <View style={{ alignItems: "center", gap: 10, paddingTop: 6 }}>
        <Mascot mood="wave" size={88} />
        <Text variant="headline" align="center">
          {tr("push.getNotifiedWhenFriendsSnap")}
        </Text>
        <Text variant="callout" color="textMuted" align="center">
          {tr("push.freshPhotosFromFriendsKnocks")}
        </Text>
      </View>
      <View style={{ gap: 8, marginTop: 20 }}>
        <Button title={tr("push.turnOnNotifications")} onPress={onAccept} />
        <Button title={tr("push.maybeLater")} variant="ghost" onPress={onLater} />
      </View>
    </Sheet>
  );
}
