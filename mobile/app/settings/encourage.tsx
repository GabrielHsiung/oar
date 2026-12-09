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

/** 設定 › 每日一句：顯示每日一句、點開看出處（偏好存在裝置），上面是今天的預覽 */
export default function EncourageScreen() {
  const { c } = useTheme();
  const { userId } = useAuth();
  const [prefs, update] = useEncouragePrefs();
  const sample = useMemo(() => pickEncouragement("daily", todayKey(), userId ?? "", ""), [userId]);

  return (
    <SettingsPage title="每日一句">
      <Animated.View layout={LinearTransition.duration(dur.base)} style={[styles.preview, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
        <Text variant="micro" style={{ color: c.primaryPressed, letterSpacing: 1 }}>
          今天的一句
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
          {prefs.enabled ? (prefs.showVerse ? "點一下看出處" : "出處已隱藏") : "已關閉"}
        </Text>
      </Animated.View>

      <Group footer="計時的時候、抵達的時候、休息的日子，會輕輕出現一句鼓勵的話，每天都不一樣。這些話的意思來自聖經，點一下可以看到原本的經文（和合本）。">
        <SwitchRow icon={Quote} iconColor={ICON.leaf} title="顯示每日一句" subtitle="在計時、抵達、休息時出現" on={prefs.enabled} onChange={(v) => update({ enabled: v })} />
        <SwitchRow
          icon={BookOpen}
          iconColor={ICON.sea}
          title="點開看出處"
          subtitle="點一下句子，顯示經文與章節"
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
