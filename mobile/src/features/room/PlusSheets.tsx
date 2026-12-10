/**
 * 和方案有關的兩個面板（RN-UX §6.9）：語氣是「更多、更漂亮」，不是被鎖住。
 * - RoomLimitSheet：同時參加的旅程到上限（免費 5 個）→「升級 Plus」／「先封存一個」
 * - PlusLockedSheet：點了 Plus 才有的東西（特別主題）→ 預覽仍可看，「升級 Plus 使用」
 * 「升級 Plus」開 /plus（Plus 頁由「我／設定」那邊負責）。
 */
import { memo } from "react";
import { StyleSheet, View } from "react-native";
import { router, type Href } from "expo-router";
import { PLANS, plusPerks } from "@paipai/core/plans";
import { palette, radii } from "@/theme";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { tr, useT } from "@/i18n";

// i18n-exempt: matches the raw (Chinese) core/server error before it is localized for display
export const isRoomLimitError = (msg: string | undefined | null) => !!msg && /同時參加\s*\d+\s*個進行中的旅程/.test(msg);

export function openPlus() {
  router.push("/plus" as Href);
}

export const RoomLimitSheet = memo(function RoomLimitSheet({
  open,
  onClose,
  onArchive,
}: {
  open: boolean;
  onClose: () => void;
  /** 「先封存一個」：預設回旅程牆 */
  onArchive?: () => void;
}) {
  const { tr } = useT();
  const max = PLANS.free.limits.maxActiveRooms;
  return (
    <Sheet open={open} onClose={onClose}>
      <View style={styles.center}>
        <Mascot mood="wow" size={88} />
        <Text variant="headline" align="center" style={{ marginTop: 10 }}>
          {tr("room.onFreeYouCanBe", { max })}</Text>
        <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 6 }}>
          {tr("room.youreAlreadyBusyLoveIt", { maxActiveRooms: PLANS.plus.limits.maxActiveRooms })}</Text>
      </View>
      <View style={styles.perk}>
        <Text style={{ fontSize: 22 }}>{plusPerks()[0].emoji}</Text>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">{plusPerks()[0].title}</Text>
          <Text variant="caption" color="textMuted">
            {plusPerks()[0].detail}
          </Text>
        </View>
      </View>
      <View style={{ gap: 10, marginTop: 16 }}>
        <Button
          title={tr("room.upgradeToPlus")}
          variant="sun"
          onPress={() => {
            onClose();
            openPlus();
          }}
        />
        <Button
          title={tr("room.archiveOneFirst")}
          variant="secondary"
          onPress={() => {
            onClose();
            if (onArchive) onArchive();
            else router.dismissTo("/rooms" as Href);
          }}
        />
      </View>
    </Sheet>
  );
});

export const PlusLockedSheet = memo(function PlusLockedSheet({
  open,
  onClose,
  title = tr("room.thisIsASpecialPaipai"),
  line = tr("room.itGivesYourWholeRoom"),
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  line?: string;
}) {
  const { tr } = useT();
  return (
    <Sheet open={open} onClose={onClose}>
      <View style={styles.center}>
        <Mascot mood="clap" size={80} />
        <Text variant="headline" align="center" style={{ marginTop: 10 }}>
          {title}
        </Text>
        <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 6 }}>
          {line}
        </Text>
      </View>
      <View style={{ gap: 10, marginTop: 18 }}>
        <Button
          title={tr("room.upgradeToPlusToUse")}
          variant="sun"
          onPress={() => {
            onClose();
            openPlus();
          }}
        />
        <Button title={tr("room.justLooking")} variant="secondary" onPress={onClose} />
      </View>
    </Sheet>
  );
});

const styles = StyleSheet.create({
  center: { alignItems: "center", paddingTop: 4 },
  perk: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 16, padding: 14, borderRadius: radii.lg, backgroundColor: palette.sun100 },
});
