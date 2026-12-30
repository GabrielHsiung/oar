/**
 * 公開房守則：開公開房（房主）或申請加入公開房之前一定要看。
 * 「同意」按鈕前 3 秒不能按（倒數），確定有看過才繼續。
 */
import { memo, useEffect, useState } from "react";
import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { ShieldAlert } from "lucide-react-native";
import { palette, radii, useTheme } from "@/theme";
import { Button } from "@/ui/Button";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";

const WAIT_S = 3;

export const PublicRulesSheet = memo(function PublicRulesSheet({
  open,
  onClose,
  onAgree,
  mode,
}: {
  open: boolean;
  onClose: () => void;
  onAgree: () => void;
  /** owner＝要把房間設成公開；join＝要申請加入公開房 */
  mode: "owner" | "join";
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const [left, setLeft] = useState(WAIT_S);
  // 小螢幕也要看得到底下兩顆按鈕：守則區最多佔螢幕一半，其餘可以捲
  const { height } = useWindowDimensions();

  // 每次打開都重新倒數
  useEffect(() => {
    if (!open) return;
    setLeft(WAIT_S);
    const id = setInterval(() => setLeft((n) => (n <= 1 ? (clearInterval(id), 0) : n - 1)), 1000);
    return () => clearInterval(id);
  }, [open]);

  const rules = [
    tr("social.pr_r1"),
    tr("social.pr_r2"),
    tr("social.pr_r3"),
    tr("social.pr_r4"),
    tr("social.pr_r5"),
  ];

  return (
    <Sheet open={open} onClose={onClose} scrollable testID="public-rules">
      <ScrollView style={{ maxHeight: Math.min(520, height * 0.5) }} showsVerticalScrollIndicator persistentScrollbar>
        <View style={styles.head}>
          <View style={[styles.icon, { backgroundColor: palette.coral100 }]}>
            <ShieldAlert size={22} color={palette.coral700} />
          </View>
          <Text variant="headline" style={{ flex: 1 }}>
            {mode === "owner" ? tr("social.pr_titleOwner") : tr("social.pr_titleJoin")}
          </Text>
        </View>
        <Text variant="callout" color="textMuted" style={{ marginTop: 8 }}>
          {tr("social.pr_intro")}
        </Text>
        <View style={[styles.box, { backgroundColor: c.surfaceMuted }]}>
          {rules.map((r, i) => (
            <View key={i} style={styles.rule}>
              <Text variant="bodyStrong" style={{ width: 20 }}>
                {i + 1}.
              </Text>
              <Text variant="callout" style={{ flex: 1 }}>
                {r}
              </Text>
            </View>
          ))}
        </View>
        <View style={[styles.box, { backgroundColor: palette.coral100 }]}>
          <Text variant="bodyStrong" style={{ color: palette.coral700 }}>
            {tr("social.pr_legalTitle")}
          </Text>
          <Text variant="callout" style={{ marginTop: 4 }}>
            {tr("social.pr_legal")}
          </Text>
        </View>
        {mode === "owner" && (
          <Text variant="caption" color="textMuted" style={{ marginTop: 10 }}>
            {tr("social.pr_ownerExtra")}
          </Text>
        )}
      </ScrollView>
      <View style={{ gap: 10, marginTop: 16 }}>
        <Button
          title={left > 0 ? tr("social.pr_agreeWait", { n: left }) : tr("social.pr_agree")}
          disabled={left > 0}
          onPress={() => {
            onClose();
            onAgree();
          }}
          testID="public-rules-agree"
        />
        <Button title={tr("social.pr_notNow")} variant="secondary" onPress={onClose} />
      </View>
    </Sheet>
  );
});

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  box: { marginTop: 14, padding: 14, borderRadius: radii.lg, gap: 8 },
  rule: { flexDirection: "row", gap: 6 },
});
