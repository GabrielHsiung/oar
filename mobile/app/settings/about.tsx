import { Platform, StyleSheet, View } from "react-native";
import Constants from "expo-constants";
import { router } from "expo-router";
import { FileText, Globe, Shield } from "lucide-react-native";
import { Group, ICON, Row, SettingsPage } from "@/features/settings/ui";
import { openWeb } from "@/lib/web";
import { Mascot } from "@/ui/Mascot";
import { Text } from "@/ui/Text";

const PLATFORM_LABEL: Record<string, string> = { ios: "iOS", android: "Android", web: "網頁" };

/** 設定 › 關於拍拍：版本、平台、隱私權政策、服務條款（App 內原生頁，離線也能看） */
export default function AboutScreen() {
  const version = Constants.expoConfig?.version ?? "0.1.0";
  const build = Constants.expoConfig?.android?.versionCode;
  return (
    <SettingsPage title="關於拍拍">
      <View style={styles.hero}>
        <Mascot mood="wave" size={104} />
        <Text variant="headline" style={{ marginTop: 8, fontWeight: "800" }}>
          拍拍 Paipai
        </Text>
        <Text variant="callout" color="textMuted" style={{ marginTop: 2 }}>
          跟朋友一起，一步一步往前
        </Text>
      </View>

      <Group>
        <Row title="版本" value={Platform.OS === "android" && build ? `${version}（${build}）` : version} />
        <Row title="平台" value={PLATFORM_LABEL[Platform.OS] ?? Platform.OS} />
      </Group>

      <Group title="條款">
        <Row icon={Shield} iconColor={ICON.leaf} title="隱私權政策" onPress={() => router.push({ pathname: "/settings/legal/[doc]", params: { doc: "privacy" } })} />
        <Row icon={FileText} iconColor={ICON.gray} title="服務條款" onPress={() => router.push({ pathname: "/settings/legal/[doc]", params: { doc: "terms" } })} />
      </Group>

      <Group>
        <Row icon={Globe} iconColor={ICON.sea} title="打開網頁版" subtitle="沒裝 App 的朋友可以用網頁" onPress={() => openWeb("/")} />
      </Group>

      <Text variant="micro" color="textFaint" align="center" style={{ marginTop: 30 }}>
        © 2026 拍拍 Paipai
      </Text>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", marginTop: 8 },
});
