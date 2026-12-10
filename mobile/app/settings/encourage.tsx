import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn, LinearTransition } from "react-native-reanimated";
import { BookOpen, Quote } from "lucide-react-native";
import { todayKey } from "@paipai/core/dates";
import { pickEncouragement } from "@paipai/core/encourage";
import { Group, ICON, SettingsPage, SwitchRow } from "@/features/settings/ui";
import { useAuth } from "@/lib/auth";
import { radii, shadow, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { EncourageLine, useEncouragePrefs } from "@/ui/EncourageLine";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";

/** 設定 › 每日一句：顯示每日一句、點開看出處（偏好存在裝置），上面是今天的預覽 */
export default function EncourageScreen() {
  const { tr, locale } = useT();
  const { c } = useTheme();
  const { userId } = useAuth();
  const [prefs, update] = useEncouragePrefs();
  const sample = useMemo(() => pickEncouragement("daily", todayKey(), userId ?? "", ""), [userId, locale]);

  return (
    <SettingsPage title={tr("settings.dailyLine")}>
      <Animated.View layout={LinearTransition.duration(dur.base)} style={[styles.preview, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
        <Text variant="micro" style={{ color: c.primaryPressed, letterSpacing: 1 }}>
          {tr("settings.todaysLine")}
        </Text>
        <View style={{ marginTop: 10, minHeight: 44, justifyContent: "center" }}>
          {prefs.enabled ? (
            <EncourageLine ctx="daily" />
          ) : (
            <Animated.View entering={FadeIn.duration(dur.fast)}>
              <Text variant="callout" align="center" style={{ color: c.textFaint, fontStyle: "italic" }}>
                {sample.text}
              </Text>
            </Animated.View>
          )}
        </View>
        <Text variant="micro" color="textFaint" style={{ marginTop: 10 }}>
          {prefs.enabled ? (prefs.showVerse ? tr("settings.tapToSeeTheSource") : tr("settings.sourceHidden")) : tr("settings.off")}
        </Text>
      </Animated.View>

      <Group footer={tr("settings.whileYoureTimingWhenYou")}>
        <SwitchRow icon={Quote} iconColor={ICON.leaf} title={tr("settings.showTheDailyLine")} subtitle={tr("settings.showsUpWhileTimingArriving")} on={prefs.enabled} onChange={(v) => update({ enabled: v })} />
        <SwitchRow
          icon={BookOpen}
          iconColor={ICON.sea}
          title={tr("settings.tapToSeeTheSource2")}
          subtitle={tr("settings.tapALineToSee")}
          on={prefs.showVerse}
          disabled={!prefs.enabled}
          onChange={(v) => update({ showVerse: v })}
        />
      </Group>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  preview: { marginTop: 18, borderRadius: radii.card, paddingVertical: 24, paddingHorizontal: 22, alignItems: "center" },
});
