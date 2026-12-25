import { useEffect, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Share as ShareIcon, X } from "lucide-react-native";
import { storage } from "@/lib/storage";
import { palette, radii, shadow, useTheme } from "@/theme";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";

/**
 * 網頁版（docs/APP-WEB.md）：iPhone／iPad 用 Safari 打開、還沒「加入主畫面」時，頂部輕輕提示一次怎麼加。
 * 加到主畫面後（navigator.standalone）全螢幕開啟、沒有網址列，才像 App。按「知道了」或 ✕ 就不再出現。
 * 原生 App 不會顯示（Platform.OS !== "web" 直接回傳 null）。
 */
const KEY = "web:installHintDismissed";

function shouldShow(): boolean {
  if (Platform.OS !== "web" || typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true || window.matchMedia?.("(display-mode: standalone)").matches;
  if (!ios || standalone) return false;
  return storage.getString(KEY) !== "1";
}

export function InstallHint() {
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!shouldShow()) return;
    const t = setTimeout(() => setShow(true), 2500);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  const dismiss = () => {
    storage.set(KEY, "1");
    setShow(false);
  };
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 8, alignItems: "center" }]}>
      <Animated.View entering={FadeInUp.duration(220)} exiting={FadeOutUp.duration(160)} style={[styles.card, { backgroundColor: c.surface }, shadow("float", c.shadow)]}>
        <Mascot mood="wave" size={44} />
        <View style={styles.copy}>
          <Text variant="bodyStrong">{tr("web.installTitle")}</Text>
          <Text variant="caption" color="textMuted" style={styles.body}>
            {tr("web.installBody")}
          </Text>
          <View style={styles.row}>
            <ShareIcon size={15} color={palette.sea500} />
            <PressableScale onPress={dismiss} haptic="light" hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("web.installDismiss")}>
              <Text variant="caption" style={{ color: palette.sea600, fontWeight: "800" }}>
                {tr("web.installDismiss")}
              </Text>
            </PressableScale>
          </View>
        </View>
        <PressableScale onPress={dismiss} haptic="light" hitSlop={10} accessibilityRole="button" accessibilityLabel={tr("web.installDismiss")} style={styles.close}>
          <X size={18} color={c.textMuted} />
        </PressableScale>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "flex-start", gap: 12, width: "92%", maxWidth: 420, padding: 14, borderRadius: radii.lg },
  copy: { flex: 1 },
  body: { marginTop: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  close: { padding: 2 },
});
