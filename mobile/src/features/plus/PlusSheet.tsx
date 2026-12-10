import { type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { Sparkles } from "lucide-react-native";
import { palette } from "@/theme";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";

/**
 * 「這是 Plus 的功能」小面板（例如免費版按「使用這個相框」）：說明＋「看看 Plus」→ /plus。
 * 不鎖基本功能，只在「更多、更漂亮」的地方出現。
 */
export function PlusSheet({ open, onClose, title, art, children }: { open: boolean; onClose: () => void; title: string; art?: ReactNode; children?: ReactNode }) {
  const { tr } = useT();
  return (
    <Sheet open={open} onClose={onClose}>
      <View style={styles.center}>
        {art ?? <Mascot mood="wow" size={84} />}
        <View style={styles.badge}>
          <Sparkles size={13} color={palette.ink900} strokeWidth={2.6} />
          <Text variant="micro" style={{ color: palette.ink900 }}>
            {tr("common.paipaiPlus")}
          </Text>
        </View>
        <Text variant="headline" align="center" style={{ marginTop: 6 }}>
          {title}
        </Text>
        {children ? (
          <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 6, maxWidth: 320 }}>
            {children}
          </Text>
        ) : null}
      </View>
      <View style={{ gap: 8, marginTop: 20 }}>
        <Button
          title={tr("plus.seePlus")}
          variant="sun"
          icon={<Sparkles size={18} color={palette.ink900} />}
          onPress={() => {
            onClose();
            router.push("/plus");
          }}
        />
        <Button title={tr("common.notNow")} variant="ghost" onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center" },
  badge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: palette.sun400, paddingHorizontal: 10, height: 24, borderRadius: 12, marginTop: 12 },
});
