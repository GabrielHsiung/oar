import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft, MailCheck, RotateCw } from "lucide-react-native";
import { haptics } from "@/lib/haptics";
import { lastSentAt, RESEND_SECONDS, sendCode, verifyCode } from "@/lib/otp";
import { palette, radii, space, useTheme } from "@/theme";
import { Button } from "@/ui/Button";
import { PressableScale } from "@/ui/PressableScale";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { useShake } from "@/ui/useShake";
import { useT } from "@/i18n";

const LEN = 6;

/** 6 格驗證碼：一個隱藏的輸入框＋六個格子；貼上、系統自動填入都可以；滿 6 碼自動送出 */
export default function Verify() {
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { email = "" } = useLocalSearchParams<{ email: string }>();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const inputRef = useRef<TextInputInstance>(null);
  const { style: shakeStyle, shake } = useShake();

  const remaining = Math.max(0, RESEND_SECONDS - Math.floor((now - lastSentAt(email)) / 1000));
  useEffect(() => {
    if (!remaining) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [remaining]);

  const submit = async (value: string) => {
    if (busy) return;
    setBusy(true);
    const err = await verifyCode(email, value);
    if (err) {
      setBusy(false);
      setError(err);
      setCode("");
      shake();
      inputRef.current?.focus();
      return;
    }
    haptics.success();
    // 登入狀態改變 → 守門自動換到首頁（快門）
  };

  const resend = async () => {
    if (remaining || busy) return;
    const err = await sendCode(email);
    setNow(Date.now());
    setError(err ?? undefined);
    if (!err) haptics.light();
  };

  return (
    <Screen edges={["top"]}>
      <View style={styles.topBar}>
        <PressableScale onPress={() => router.back()} haptic="select" accessibilityLabel={tr("common.back")} style={styles.back} hitSlop={8}>
          <ChevronLeft size={28} color={c.text} />
        </PressableScale>
      </View>
      <KeyboardAwareScrollView bottomOffset={24} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}>
        <Animated.View entering={FadeIn.duration(300)} style={styles.hero}>
          <View style={[styles.icon, { backgroundColor: c.successSoft }]}>
            <MailCheck size={34} color={palette.leaf600} />
          </View>
          <Text variant="title" align="center" style={{ marginTop: 16 }}>
            {tr("auth.checkYourInbox")}
          </Text>
          <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 6 }} selectable>
            {email}
          </Text>
          <Text variant="caption" color="textMuted" align="center" style={{ marginTop: 18 }}>
            {tr("auth.enterThe6DigitCode")}
          </Text>
        </Animated.View>

        <Animated.View style={shakeStyle}>
          <Pressable onPress={() => inputRef.current?.focus()} accessibilityLabel={tr("auth.verificationCodeDigitsEntered", { count: code.length })} style={styles.boxes}>
            {Array.from({ length: LEN }, (_, i) => (
              <CodeBox key={i} char={code[i]} active={focused && !busy && i === Math.min(code.length, LEN - 1)} invalid={!!error} />
            ))}
          </Pressable>
          <TextInput
            ref={inputRef}
            value={code}
            onChangeText={(t) => {
              const digits = t.replace(/\D/g, "").slice(0, LEN);
              if (digits.length > code.length) haptics.select();
              setCode(digits);
              if (error) setError(undefined);
              if (digits.length === LEN) void submit(digits);
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            autoFocus
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            maxLength={LEN}
            caretHidden
            style={styles.hidden}
            accessibilityElementsHidden
            importantForAccessibility="no"
          />
        </Animated.View>

        {error && (
          <Animated.View entering={FadeIn}>
            <Text variant="caption" align="center" style={{ color: palette.coral700, marginTop: 14 }} accessibilityLiveRegion="polite">
              {error}
            </Text>
          </Animated.View>
        )}

        <Button title={busy ? tr("auth.signingIn") : tr("auth.signIn")} busy={busy} disabled={code.length !== LEN} onPress={() => void submit(code)} style={{ marginTop: 28 }} />
        <Button
          variant="ghost"
          size="md"
          title={remaining ? tr("auth.resendInS", { remaining }) : tr("auth.resendCode")}
          icon={<RotateCw size={18} color={remaining ? c.textFaint : c.primary} />}
          disabled={remaining > 0}
          onPress={resend}
          style={{ marginTop: 8 }}
        />
      </KeyboardAwareScrollView>
    </Screen>
  );
}

/** 一格：輸入中的那格藍框＋游標閃爍；填了字輕輕彈一下 */
function CodeBox({ char, active, invalid }: { char?: string; active: boolean; invalid: boolean }) {
  const { c } = useTheme();
  const caret = useSharedValue(1);
  useEffect(() => {
    caret.value = active ? withRepeat(withSequence(withTiming(0, { duration: 450 }), withTiming(1, { duration: 450 })), -1) : 0;
  }, [active, caret]);
  const caretStyle = useAnimatedStyle(() => ({ opacity: caret.value }));
  return (
    <View
      style={[
        styles.box,
        { backgroundColor: c.surface, borderColor: invalid ? c.danger : active ? c.primary : char ? c.primarySoft : c.line },
      ]}
    >
      {char ? (
        <Animated.View entering={FadeIn.duration(120)}>
          <Text variant="title" tabular style={{ fontSize: 28 }}>
            {char}
          </Text>
        </Animated.View>
      ) : active ? (
        <Animated.View style={[styles.caret, { backgroundColor: c.primary }, caretStyle]} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { height: 48, justifyContent: "center", paddingHorizontal: 8 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  scroll: { flexGrow: 1, paddingHorizontal: space.page, paddingTop: 8 },
  hero: { alignItems: "center", marginBottom: 24 },
  icon: { width: 72, height: 72, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  boxes: { flexDirection: "row", justifyContent: "center", gap: 8 },
  box: { width: 48, height: 60, borderRadius: radii.md, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  caret: { width: 2, height: 28, borderRadius: 1 },
  hidden: { position: "absolute", opacity: 0, width: 1, height: 1 },
});
