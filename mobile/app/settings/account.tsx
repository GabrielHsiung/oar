import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { Check, Mail } from "lucide-react-native";
import { LINK_ERRORS, linkGoogle, loadIdentities, unlinkGoogle, type Identities } from "@/features/settings/account";
import { ConfirmSheet } from "@/features/settings/sheets";
import { Group, ICON, RowIcon, SettingsPage } from "@/features/settings/ui";
import { haptics } from "@/lib/haptics";
import { palette, radii, useTheme } from "@/theme";
import { GoogleG } from "@/ui/GoogleG";
import { PressableScale } from "@/ui/PressableScale";
import { Skeleton } from "@/ui/Skeleton";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { useT } from "@/i18n";

/**
 * 設定 › 登入方式：Email（一定有）＋ Google（連結／解除）。
 * 同一個 Email 的 Google 第一次登入時 Supabase 會自動合併；這裡處理「不同 Email」或想先綁好的情況。
 */
export default function AccountScreen() {
  const { tr } = useT();
  const { c } = useTheme();
  const toast = useToast();
  const [ids, setIds] = useState<Identities | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const load = useCallback(async () => setIds(await loadIdentities()), []);
  useEffect(() => {
    void load();
  }, [load]);

  const google = ids?.list.find((x) => x.provider === "google");
  const canUnlink = !!google && (ids?.list.length ?? 0) > 1;
  const googleEmail = (google?.identity_data as { email?: string } | undefined)?.email;

  const link = async () => {
    setBusy(true);
    const r = await linkGoogle();
    setBusy(false);
    if (r.ok) {
      haptics.success();
      toast(tr("settings.googleLinkedNextTimeYou"));
      void load();
    } else if (!r.cancelled) {
      haptics.warning();
      toast(LINK_ERRORS[r.error ?? "google_failed"]);
    }
  };

  const unlink = async () => {
    if (!google) return;
    setBusy(true);
    const ok = await unlinkGoogle(google);
    setBusy(false);
    setConfirm(false);
    if (!ok) {
      haptics.warning();
      return toast(tr("settings.couldntUnlinkGiveItAnother"));
    }
    haptics.success();
    toast(tr("settings.googleUnlinked"));
    void load();
  };

  return (
    <SettingsPage title={tr("settings.signInMethod")}>
      <Group title={tr("settings.youCanSignInWith")} footer={tr("settings.onceLinkedAnEmailCode")}>
        <View style={styles.row}>
          <RowIcon icon={Mail} color={ICON.sea} />
          <View style={styles.text}>
            <Text variant="body">Email</Text>
            {ids === undefined ? (
              <Skeleton width={160} height={13} style={{ marginTop: 4 }} />
            ) : (
              <Text variant="caption" color="textMuted" numberOfLines={1}>
                {ids?.email ?? tr("settings.couldntLoadThisCheckBack")}
              </Text>
            )}
          </View>
          <Check size={20} color={c.primary} strokeWidth={3} accessibilityLabel={tr("settings.enabled")} />
        </View>

        <View style={styles.row}>
          <View style={[styles.gIcon, { borderColor: c.line }]}>
            <GoogleG size={17} />
          </View>
          <View style={styles.text}>
            <Text variant="body">Google</Text>
            {ids === undefined ? (
              <Skeleton width={120} height={13} style={{ marginTop: 4 }} />
            ) : (
              <Text variant="caption" color="textMuted" numberOfLines={1}>
                {google ? (googleEmail ?? tr("settings.linked")) : tr("settings.notLinked")}
              </Text>
            )}
          </View>
          {ids === undefined ? null : google ? (
            canUnlink ? (
              <PressableScale haptic="select" onPress={() => setConfirm(true)} accessibilityLabel={tr("settings.unlinkGoogle")} style={[styles.pill, { backgroundColor: c.surfaceMuted }]}>
                <Text variant="caption" color="textMuted" style={{ fontWeight: "700" }}>
                  {tr("settings.unlink")}
                </Text>
              </PressableScale>
            ) : (
              <Check size={20} color={c.primary} strokeWidth={3} accessibilityLabel={tr("settings.linked")} />
            )
          ) : (
            <PressableScale onPress={() => void link()} disabled={busy} accessibilityLabel={tr("settings.linkGoogle")} style={[styles.pill, { backgroundColor: c.primary }]}>
              {busy ? (
                <Animated.View entering={FadeIn.duration(120)}>
                  <ActivityIndicator size="small" color="#fff" />
                </Animated.View>
              ) : (
                <Text variant="caption" style={{ color: c.onPrimary, fontWeight: "800" }}>
                  {tr("settings.link")}
                </Text>
              )}
            </PressableScale>
          )}
        </View>
      </Group>

      <ConfirmSheet
        open={confirm}
        onClose={() => setConfirm(false)}
        mood="wow"
        title={tr("settings.unlinkGoogle2")}
        body={tr("settings.afterThisYouCanOnly", { v: ids?.email ? tr("settings.emailInParens", { email: ids.email }) : "" })}
        confirmLabel={tr("settings.unlink")}
        danger
        busy={busy}
        onConfirm={() => void unlink()}
      />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, minHeight: 62, paddingVertical: 10 },
  text: { flex: 1, gap: 2 },
  gIcon: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: palette.white, borderWidth: 1 },
  pill: { height: 34, minWidth: 64, paddingHorizontal: 14, borderRadius: radii.pill, alignItems: "center", justifyContent: "center" },
});
