import { useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View, type TextInputInstance } from "react-native";
import { router } from "expo-router";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Animated, { FadeIn, FadeInDown, useReducedMotion } from "react-native-reanimated";

/**
 * 冷開機直接落在登入頁時不做進場動畫：Reanimated 的 entering 在 Splash 還蓋著、或系統關掉動畫時有機會停在起點（透明），
 * 整頁只剩底部一行字（煙霧測試實測）。從介紹頁點進來（App 已經開了一陣子）才淡入。
 */
const JS_STARTED_AT = Date.now();
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Mail, Send, UserPlus } from "lucide-react-native";
import { EMAIL_RE } from "@paipai/core/auth/email";
import { signInWithGoogle } from "@/lib/google";
import { lastSentAt, RESEND_SECONDS, sendCode } from "@/lib/otp";
import { palette, radii, shadow, space, useTheme } from "@/theme";
import { Button } from "@/ui/Button";
import { GoogleG } from "@/ui/GoogleG";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { TextField } from "@/ui/TextField";
import { useShake } from "@/ui/useShake";
import { useT } from "@/i18n";

/** 登入：Google（系統瀏覽器）或 Email 6 位數驗證碼。第一次使用自動建立帳號。 */
export default function Login() {
  const reduce = useReducedMotion();
  const [animateIn] = useState(() => !reduce && Date.now() - JS_STARTED_AT > 2500);
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string>();
  const [sending, setSending] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState<string>();
  const inputRef = useRef<TextInputInstance>(null);
  const { style: shakeStyle, shake } = useShake();

  const submit = async () => {
    const address = email.trim().toLowerCase();
    if (!EMAIL_RE.test(address)) {
      setEmailError(tr("auth.pleaseEnterAValidEmail"));
      shake();
      return;
    }
    setEmailError(undefined);
    // 一分鐘內寄過同一個地址：直接去輸入驗證碼，不要再寄
    if (Date.now() - lastSentAt(address) < RESEND_SECONDS * 1000) {
      router.push({ pathname: "/verify", params: { email: address } });
      return;
    }
    setSending(true);
    const err = await sendCode(address);
    setSending(false);
    if (err) {
      setEmailError(err);
      shake();
      return;
    }
    router.push({ pathname: "/verify", params: { email: address } });
  };

  const google = async () => {
    if (googleBusy) return;
    setGoogleError(undefined);
    setGoogleBusy(true);
    const res = await signInWithGoogle();
    setGoogleBusy(false);
    // 成功時登入狀態一改變，守門就會自動換到首頁
    if (!res.ok && !res.cancelled && res.message) setGoogleError(res.message);
  };

  return (
    <Screen edges={["top"]}>
      <KeyboardAwareScrollView
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}
      >
        <Animated.View entering={animateIn ? FadeIn.duration(360) : undefined} style={styles.hero}>
          <Mascot mood="wave" size={132} />
          <Text variant="title" align="center" style={{ marginTop: 18 }}>
            {tr("auth.signInToPaipai")}
          </Text>
          <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 6 }}>
            {tr("auth.noPasswordOneTapAnd")}
          </Text>
        </Animated.View>

        <Animated.View entering={animateIn ? FadeInDown.delay(60).springify().damping(20) : undefined} style={{ gap: 10 }}>
          <PressableScale
            onPress={google}
            disabled={googleBusy}
            accessibilityLabel={tr("auth.continueWithGoogle")}
            style={[styles.google, { backgroundColor: c.surface, borderColor: c.line }, shadow("card", c.shadow)]}
          >
            {googleBusy ? <ActivityIndicator color={c.textMuted} /> : <GoogleG />}
            <Text variant="bodyStrong" style={{ fontSize: 17 }}>
              {googleBusy ? tr("auth.openingGoogle") : tr("auth.continueWithGoogle")}
            </Text>
          </PressableScale>
          {googleError && (
            <Animated.View entering={FadeIn} style={[styles.note, { backgroundColor: c.accentSoft }]}>
              <Text variant="caption" style={{ color: palette.sun700 }} accessibilityLiveRegion="polite">
                {googleError}
              </Text>
            </Animated.View>
          )}
        </Animated.View>

        <Animated.View entering={animateIn ? FadeInDown.delay(120).springify().damping(20) : undefined} style={styles.divider} accessibilityLabel={tr("auth.orUseEmail")}>
          <View style={[styles.line, { backgroundColor: c.line }]} />
          <View style={styles.dividerLabel}>
            <Mail size={15} color={c.textMuted} />
            <Text variant="caption" color="textMuted">
              {tr("auth.orUseEmail")}
            </Text>
          </View>
          <View style={[styles.line, { backgroundColor: c.line }]} />
        </Animated.View>

        <Animated.View entering={animateIn ? FadeInDown.delay(180).springify().damping(20) : undefined} style={{ gap: 12 }}>
          <Animated.View style={shakeStyle}>
            <TextField
              ref={inputRef}
              icon={<Mail size={20} color={emailError ? c.danger : c.textMuted} />}
              invalid={!!emailError}
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                if (emailError) setEmailError(undefined);
              }}
              placeholder="name@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="send"
              onSubmitEditing={submit}
              accessibilityLabel="Email"
              testID="login-email"
            />
          </Animated.View>
          {emailError && (
            <Text variant="caption" style={{ color: palette.coral700 }} accessibilityLiveRegion="polite">
              {emailError}
            </Text>
          )}
          <Button title={sending ? tr("auth.sending") : tr("auth.sendCode")} icon={<Send size={20} color="#fff" />} busy={sending} onPress={submit} testID="login-send" />
        </Animated.View>

        <View style={styles.footer}>
          <UserPlus size={16} color={c.textMuted} />
          <Text variant="caption" color="textMuted">
            {tr("auth.firstTimeWellCreateYour")}
          </Text>
        </View>
      </KeyboardAwareScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, paddingHorizontal: space.page, paddingTop: 36 },
  hero: { alignItems: "center", marginBottom: 36 },
  google: {
    height: 56,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth * 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  note: { borderRadius: radii.md, paddingHorizontal: 14, paddingVertical: 10 },
  divider: { flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 26 },
  dividerLabel: { flexDirection: "row", alignItems: "center", gap: 6 },
  line: { flex: 1, height: StyleSheet.hairlineWidth * 2 },
  footer: { marginTop: "auto", paddingTop: 36, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
});
