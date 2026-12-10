import { StyleSheet, View } from "react-native";
import { Redirect, useLocalSearchParams } from "expo-router";
import { ExternalLink } from "lucide-react-native";
import { isLegalDoc, LEGAL } from "@/features/settings/legal";
import { SettingsPage } from "@/features/settings/ui";
import { openWeb } from "@/lib/web";
import { radii, shadow, useTheme } from "@/theme";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";

/** 隱私權政策／服務條款（原生顯示；內容見 src/features/settings/legal.ts） */
export default function LegalScreen() {
  const { tr } = useT();
  const { c } = useTheme();
  const { doc } = useLocalSearchParams<{ doc?: string }>();
  if (!isLegalDoc(doc)) return <Redirect href="/settings/about" />;
  const d = LEGAL[doc];
  return (
    <SettingsPage title={d.title}>
      <Text variant="caption" color="textMuted" style={{ marginLeft: 4 }}>
        {tr("settings.draftLastUpdated", { updated: d.updated })}
      </Text>
      <View style={[styles.card, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
        {d.sections.map((s, i) => (
          <View key={s.heading} style={i > 0 ? { marginTop: 20 } : undefined}>
            <Text variant="section" accessibilityRole="header">
              {s.heading}
            </Text>
            {s.paragraphs?.map((p) => (
              <Text key={p} variant="callout" style={styles.p}>
                {p}
              </Text>
            ))}
            {s.bullets?.map((b) => (
              <View key={b} style={styles.li}>
                <View style={[styles.dot, { backgroundColor: c.primary }]} />
                <Text variant="callout" style={[styles.p, { flex: 1, marginTop: 0 }]}>
                  {b}
                </Text>
              </View>
            ))}
          </View>
        ))}
      </View>
      <PressableScale haptic="select" onPress={() => openWeb(d.path)} style={styles.web} accessibilityLabel={tr("settings.openInBrowser")}>
        <ExternalLink size={16} color={c.primaryPressed} />
        <Text variant="callout" style={{ color: c.primaryPressed, fontWeight: "700" }}>
          {tr("settings.openInBrowser")}
        </Text>
      </PressableScale>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 14, borderRadius: radii.card, padding: 20 },
  p: { marginTop: 8, lineHeight: 24, fontWeight: "400" },
  li: { flexDirection: "row", gap: 10, marginTop: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 9 },
  web: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 48, marginTop: 14 },
});
