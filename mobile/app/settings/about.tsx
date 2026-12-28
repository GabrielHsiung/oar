import { Platform, StyleSheet, View } from "react-native";
import Constants from "expo-constants";
import { router } from "expo-router";
import { FileText, Globe, Shield, Sparkles } from "lucide-react-native";
import { Group, ICON, Row, SettingsPage } from "@/features/settings/ui";
import { openWeb } from "@/lib/web";
import { Mascot } from "@/ui/Mascot";
import { Text } from "@/ui/Text";
import { localized, tr, useT } from "@/i18n";

const PLATFORM_LABEL: Record<string, string> = localized(() => ({ ios: "iOS", android: "Android", web: tr("settings.website") }));

/** 設定 › 關於拍拍：版本、平台、隱私權政策、服務條款（App 內原生頁，離線也能看） */
export default function AboutScreen() {
  const { tr } = useT();
  const version = Constants.expoConfig?.version ?? "0.1.0";
  const build = Constants.expoConfig?.android?.versionCode;
  return (
    <SettingsPage title={tr("settings.aboutPaipai")}>
      <View style={styles.hero}>
        <Mascot mood="wave" size={104} />
        <Text variant="headline" style={{ marginTop: 8, fontWeight: "800" }}>
          {tr("settings.paipai")}
        </Text>
        <Text variant="callout" color="textMuted" style={{ marginTop: 2 }}>
          {tr("settings.movingForwardWithFriendsOne")}
        </Text>
      </View>

      <Group>
        <Row title={tr("settings.version")} value={Platform.OS === "android" && build ? tr("settings.versionBuild", { version, build }) : version} />
        <Row title={tr("settings.platform")} value={PLATFORM_LABEL[Platform.OS] ?? Platform.OS} />
      </Group>

      <Group>
        <Row icon={Sparkles} iconColor={ICON.sun} title={tr("settings.howPaipaiWorks")} onPress={() => router.push("/settings/intro")} testID="about-intro" />
      </Group>

      <Group title={tr("settings.legal")}>
        <Row icon={Shield} iconColor={ICON.leaf} title={tr("settings.privacyPolicy")} onPress={() => router.push({ pathname: "/settings/legal/[doc]", params: { doc: "privacy" } })} />
        <Row icon={FileText} iconColor={ICON.gray} title={tr("settings.termsOfService")} onPress={() => router.push({ pathname: "/settings/legal/[doc]", params: { doc: "terms" } })} />
      </Group>

      {/* 網頁版本身不需要「打開網頁版」 */}
      {Platform.OS !== "web" && (
        <Group>
          <Row icon={Globe} iconColor={ICON.sea} title={tr("settings.openTheWebVersion")} subtitle={tr("settings.friendsWithoutTheAppCan")} onPress={() => openWeb("/")} />
        </Group>
      )}

      <Text variant="micro" color="textFaint" align="center" style={{ marginTop: 30 }}>
        {tr("settings.s2026Paipai")}
      </Text>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", marginTop: 8 },
});
