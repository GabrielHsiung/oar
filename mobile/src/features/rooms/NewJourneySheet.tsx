import { memo } from "react";
import { StyleSheet, View } from "react-native";
import { router, type Href } from "expo-router";
import { ChevronRight, Compass, Plus, Ticket, type LucideIcon } from "lucide-react-native";
import { palette, useTheme } from "@/theme";
import { PressableScale } from "@/ui/PressableScale";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";

const TONES = {
  sea: { bg: palette.sea50, fg: palette.sea600 },
  sun: { bg: palette.sun100, fg: palette.sun700 },
  leaf: { bg: palette.leaf50, fg: palette.leaf600 },
} as const;

/** 「新增旅程」：建立新旅程／輸入邀請碼／逛逛公開房間（相機頁房間泡泡最後的「＋」） */
export const NewJourneySheet = memo(function NewJourneySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { tr } = useT();
  const go = (href: string, tab = false) => {
    onClose();
    // 面板關掉的動畫跑完再換頁（Modal 還在時 push 原生頁，Android 上會蓋在面板下面）
    setTimeout(() => (tab ? router.navigate(href as Href) : router.push(href as Href)), 220);
  };
  return (
    <Sheet open={open} onClose={onClose} testID="new-journey-sheet">
      <Text variant="headline" style={{ marginBottom: 12 }}>
        {tr("rooms.newJourney")}
      </Text>
      <View style={{ gap: 4 }}>
        <Row icon={Plus} tone="sea" title={tr("rooms.startANewJourney")} line={tr("rooms.getAFewFriendsAnd")} onPress={() => go("/room/new")} testID="new-journey-create" />
        <Row icon={Ticket} tone="sun" title={tr("common.enterInviteCode")} line={tr("rooms.the6CharacterCodeFrom")} onPress={() => go("/join")} testID="new-journey-join" />
        <Row icon={Compass} tone="leaf" title={tr("rooms.browsePublicRooms")} line={tr("rooms.findNewBuddies")} onPress={() => go("/explore", true)} testID="new-journey-explore" />
      </View>
    </Sheet>
  );
});

function Row({ icon: Icon, tone, title, line, onPress, testID }: { icon: LucideIcon; tone: keyof typeof TONES; title: string; line: string; onPress: () => void; testID: string }) {
  const { c } = useTheme();
  const t = TONES[tone];
  return (
    <PressableScale onPress={onPress} haptic="light" scaleTo={0.98} accessibilityLabel={title} style={styles.row} testID={testID}>
      <View style={[styles.icon, { backgroundColor: t.bg }]}>
        <Icon size={22} color={t.fg} strokeWidth={2.4} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="caption" color="textMuted">
          {line}
        </Text>
      </View>
      <ChevronRight size={20} color={c.textFaint} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 64, paddingVertical: 8 },
  icon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
});
