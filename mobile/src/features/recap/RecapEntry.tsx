/**
 * 「本週回顧」入口（M4）：我 › 數字下面、旅程 › 進度。點了開 /recap（故事卡，可以分享成限時動態）。
 * 旅程已經結束時（進度分頁）多一顆「我的旅程回顧」。
 */
import { memo } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { router, type Href } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { ChevronRight, Film, Sparkles } from "lucide-react-native";
import { openJourneyReview } from "@/features/review";
import { palette, radii, shadow, useTheme } from "@/theme";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";

export const RecapEntry = memo(function RecapEntry({ style, journeyRoomId }: { style?: StyleProp<ViewStyle>; journeyRoomId?: string }) {
  const { tr } = useT();
  const { c } = useTheme();
  return (
    <View style={[{ gap: 10 }, style]}>
      {journeyRoomId ? (
        <PressableScale
          haptic="light"
          onPress={() => openJourneyReview(journeyRoomId)}
          accessibilityLabel={tr("review.summarySeeReview")}
          testID="entry-journey-review"
          style={[styles.box, shadow("card", c.shadow)]}
        >
          <LinearGradient colors={[palette.sun400, palette.coral400]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <Sparkles size={22} color={palette.ink900} />
          <Text variant="bodyStrong" style={{ flex: 1, color: palette.ink900 }}>
            {tr("review.summarySeeReview")}
          </Text>
          <ChevronRight size={20} color={palette.ink900} />
        </PressableScale>
      ) : null}
      <PressableScale
        haptic="light"
        onPress={() => router.push("/recap?period=week" as Href)}
        accessibilityLabel={[tr("recap.weeklyRecap"), tr("recap.entrySub")].join(tr("settings.listSeparator"))}
        testID="entry-recap-week"
        style={[styles.box, shadow("card", c.shadow)]}
      >
        <LinearGradient colors={[palette.sea400, palette.sea700]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <Film size={22} color={palette.white} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" style={{ color: palette.white }}>
            {tr("recap.weeklyRecap")}
          </Text>
          <Text variant="caption" style={{ color: "rgba(255,255,255,0.85)" }}>
            {tr("recap.entrySub")}
          </Text>
        </View>
        <PressableScale
          haptic="select"
          onPress={() => router.push("/recap?period=month" as Href)}
          accessibilityLabel={tr("recap.monthlyRecap")}
          testID="entry-recap-month"
          style={styles.month}
        >
          <Text variant="caption" style={{ color: palette.white, fontWeight: "800" }}>
            {tr("recap.monthlyRecap")}
          </Text>
        </PressableScale>
      </PressableScale>
    </View>
  );
});

const styles = StyleSheet.create({
  box: { minHeight: 64, borderRadius: radii.lg, overflow: "hidden", flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  month: { paddingHorizontal: 12, height: 32, borderRadius: radii.pill, backgroundColor: "rgba(255,255,255,0.22)", justifyContent: "center" },
});
