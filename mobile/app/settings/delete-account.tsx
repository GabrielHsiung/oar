import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInRight, FadeOutLeft, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { useActions, useSync } from "@/data/store";
import { ConfirmSheet } from "@/features/settings/sheets";
import { goBack, SettingsPage } from "@/features/settings/ui";
import { useAuth } from "@/lib/auth";
import { haptics } from "@/lib/haptics";
import { radii, shadow, useTheme } from "@/theme";
import { dur, spring } from "@/theme/motion";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { Text } from "@/ui/Text";
import { TextField } from "@/ui/TextField";
import { useToast } from "@/ui/Toast";
import { localizeError, localized, tr, useT } from "@/i18n";

const LOST: { emoji: string; text: string }[] = localized(() => [
  { emoji: "🙂", text: tr("settings.yourNameAvatarAndBio") },
  { emoji: "📸", text: tr("settings.yourRecordsPhotosReflectionsComments") },
  { emoji: "⛵", text: tr("settings.roomsYouCreatedIfOther") },
]);

/**
 * 刪除帳號（RN-UX §6.11，商店要求 App 內可刪）：
 * 1. 說明會消失什麼 → 2. 輸入「刪除」兩個字，按鈕才亮 → 3. 最後確認面板 → 後端 delete_my_account
 * → 登出回登入頁，Toast「帳號已刪除…」。後端失敗（例如 RPC 還沒上線）時留在這頁、說明清楚。
 */
export default function DeleteAccountScreen() {
  const { tr } = useT();
  const { c } = useTheme();
  const toast = useToast();
  const actions = useActions();
  const sync = useSync();
  const { signOut } = useAuth();
  const [step, setStep] = useState<1 | 2>(1);
  const [typed, setTyped] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 要打的確認字（「刪除」／"DELETE"）；英文不分大小寫
  const WORD = tr("settings.deleteWord");
  const ok = typed.trim().toLocaleLowerCase() === WORD.toLocaleLowerCase();

  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const tryDelete = () => {
    if (!ok) {
      haptics.warning();
      shake.value = withSequence(withTiming(-8, { duration: 50 }), withTiming(8, { duration: 50 }), withTiming(-5, { duration: 50 }), withSpring(0, spring.snappy));
      return;
    }
    if (!sync.online) {
      haptics.warning();
      setError(tr("settings.deletingYourAccountNeedsInternet"));
      return;
    }
    setError(null);
    setConfirm(true);
  };

  const run = async () => {
    setBusy(true);
    let r: { ok: true } | { ok: false; error: string };
    try {
      r = await actions.deleteAccount();
    } catch {
      r = { ok: false, error: tr("settings.theDeletionDidntGoThrough") };
    }
    if (!r.ok) {
      setBusy(false);
      setConfirm(false);
      haptics.warning();
      setError(localizeError(r.error));
      return;
    }
    haptics.success();
    toast(tr("settings.accountDeletedThankYouFor"));
    // 引擎已經登出；再清一次本機快照（換帳號不會看到上一個人的資料）
    await signOut();
  };

  return (
    <SettingsPage title={tr("settings.deleteAccount")}>
      {step === 1 ? (
        <Animated.View key="s1" exiting={FadeOutLeft.duration(dur.fast)}>
          <View style={styles.hero}>
            <Mascot mood="sleepy" size={96} />
          </View>
          <Text variant="callout" style={styles.lead}>
            {tr("settings.onceDeletedAllOfThis")}
          </Text>
          <View style={[styles.card, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
            {LOST.map((x) => (
              <View key={x.emoji} style={styles.li}>
                <Text style={{ fontSize: 18 }}>{x.emoji}</Text>
                <Text variant="callout" style={{ flex: 1, lineHeight: 22, fontWeight: "400" }}>
                  {x.text}
                </Text>
              </View>
            ))}
          </View>
          <Text variant="caption" color="textMuted" style={{ marginTop: 14, marginHorizontal: 6 }}>
            {tr("settings.ifYouJustNeedA")}
          </Text>
          <View style={{ gap: 8, marginTop: 26 }}>
            <Button title={tr("common.continue")} variant="secondary" onPress={() => setStep(2)} />
            <Button title={tr("common.neverMind")} variant="ghost" onPress={goBack} />
          </View>
        </Animated.View>
      ) : (
        <Animated.View key="s2" entering={FadeInRight.duration(dur.base)}>
          <Text variant="callout" style={styles.lead}>
            {tr("settings.type")}
            <Text variant="callout" style={{ color: c.danger, fontWeight: "800" }}>
              {WORD}
            </Text>
            {tr("settings.belowToConfirmYouWant")}
          </Text>
          <Animated.View style={[{ marginTop: 14 }, shakeStyle]}>
            <TextField
              value={typed}
              onChangeText={(t) => {
                setTyped(t);
                setError(null);
              }}
              placeholder={WORD}
              autoFocus
              autoCorrect={false}
              autoComplete="off"
              accessibilityLabel={tr("settings.typeToConfirm", { WORD })}
              returnKeyType="done"
              onSubmitEditing={tryDelete}
              invalid={!!error}
              style={{ textAlign: "center", fontSize: 20, fontWeight: "700", letterSpacing: 6 }}
            />
          </Animated.View>
          {error ? (
            <Animated.View entering={FadeIn.duration(dur.fast)} style={[styles.error, { backgroundColor: c.dangerSoft }]}>
              <Text variant="callout" style={{ color: "#c2372b", lineHeight: 21 }}>
                {error}
              </Text>
            </Animated.View>
          ) : null}
          <View style={{ gap: 8, marginTop: 22 }}>
            <Button title={tr("settings.deleteAccountPermanently")} variant="danger" onPress={tryDelete} style={!ok ? { opacity: 0.4 } : undefined} accessibilityLabel={ok ? tr("settings.deleteAccountPermanently") : tr("settings.typeFirst", { WORD })} />
            <Button title={tr("settings.cancel")} variant="ghost" onPress={goBack} />
          </View>
        </Animated.View>
      )}

      <ConfirmSheet
        open={confirm}
        onClose={() => setConfirm(false)}
        mood="wow"
        title={tr("settings.finalCheck")}
        body={tr("settings.onceYouTapThisYour")}
        confirmLabel={tr("settings.deletePermanently")}
        cancelLabel={tr("settings.letMeThink")}
        danger
        busy={busy}
        onConfirm={() => void run()}
      />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", marginTop: 6 },
  lead: { marginTop: 14, marginHorizontal: 6, lineHeight: 23, fontWeight: "500" },
  card: { marginTop: 12, borderRadius: radii.card, padding: 18, gap: 14 },
  li: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  error: { marginTop: 12, borderRadius: radii.md, padding: 14 },
});
