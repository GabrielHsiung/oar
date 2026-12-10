import { View } from "react-native";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";

/**
 * 系統詢問之前，先用自己的話問一次（拍完第一張照片後）：
 * 按「開啟通知」才跳系統的權限詢問；「之後再說」不跳（系統詢問只有一次機會，留到使用者想要的時候）。
 */
export function PushAskSheet({ open, onAccept, onLater }: { open: boolean; onAccept: () => void; onLater: () => void }) {
  return (
    <Sheet open={open} onClose={onLater}>
      <View style={{ alignItems: "center", gap: 10, paddingTop: 6 }}>
        <Mascot mood="wave" size={88} />
        <Text variant="headline" align="center">
          朋友拍照時通知你？
        </Text>
        <Text variant="callout" color="textMuted" align="center">
          朋友剛拍了、有人敲你一下、每日提醒，都會即時跳通知。隨時可以在「我 › 通知與敲一下」關掉。
        </Text>
      </View>
      <View style={{ gap: 8, marginTop: 20 }}>
        <Button title="開啟通知" onPress={onAccept} />
        <Button title="之後再說" variant="ghost" onPress={onLater} />
      </View>
    </Sheet>
  );
}
