import { useState } from "react";
import { ActivityIndicator, Platform, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeOut, ZoomIn } from "react-native-reanimated";
import { Bug, ImagePlus, Lightbulb, X, type LucideIcon } from "lucide-react-native";
import { useMe } from "@/features/settings/hooks";
import { goBack, SettingsPage } from "@/features/settings/ui";
import { pickImage, removeStoredPhoto, uploadFeedbackShot } from "@/features/settings/upload";
import { PhotoImage } from "@/features/social/PhotoImage";
import { haptics } from "@/lib/haptics";
import { radii, shadow, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { localized, tr, useT } from "@/i18n";

type Kind = "feedback" | "bug";
const KINDS: { id: Kind; label: string; Icon: LucideIcon }[] = localized(() => [
  { id: "feedback", label: tr("settings.ideasOrSuggestions"), Icon: Lightbulb },
  { id: "bug", label: tr("settings.reportAProblem"), Icon: Bug },
]);

/** 設定 › 意見回饋／回報問題：文字＋選填截圖（上傳到 feedback/{uid}/），連同 App 版本與平台送出 */
export default function FeedbackScreen() {
  const { tr } = useT();
  const { c } = useTheme();
  const toast = useToast();
  const { me, actions } = useMe();
  const [kind, setKind] = useState<Kind>("feedback");
  const [message, setMessage] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [focused, setFocused] = useState(false);

  const attach = async () => {
    if (!me) return;
    const picked = await pickImage(false);
    if (!picked.ok) {
      if (picked.error) toast(picked.error);
      return;
    }
    setUploading(true);
    try {
      setPhoto(await uploadFeedbackShot(picked, me.id));
      haptics.light();
    } catch (e) {
      haptics.warning();
      toast(e instanceof Error ? e.message : tr("settings.theScreenshotDidntUploadPlease"));
    } finally {
      setUploading(false);
    }
  };

  const send = async () => {
    if (!message.trim() || busy || uploading) return;
    setBusy(true);
    const r = await actions.submitFeedback({ kind, message, photo });
    setBusy(false);
    if (!r.ok) {
      haptics.warning();
      return toast(r.error);
    }
    haptics.success();
    setDone(true);
  };

  if (done) {
    return (
      <SettingsPage title={tr("settings.thankYou")} largeTitle={false}>
        <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.thanks}>
          <Mascot mood="clap" size={120} />
          <Text variant="headline" align="center" style={{ marginTop: 14 }}>
            {tr("settings.gotItThankYou")}
          </Text>
          <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 8, maxWidth: 300 }}>
            {kind === "bug" ? tr("settings.wellTrackDownTheProblem") : tr("settings.weReadEveryIdeaAnd")}
          </Text>
          <Button title={tr("common.ok")} onPress={goBack} style={{ alignSelf: "stretch", marginTop: 28 }} />
        </Animated.View>
      </SettingsPage>
    );
  }

  return (
    <SettingsPage title={tr("settings.feedback")}>
      <View style={styles.kinds} accessibilityRole="radiogroup" accessibilityLabel={tr("settings.whatWouldYouLikeTo")}>
        {KINDS.map(({ id, label, Icon }) => {
          const on = kind === id;
          return (
            <PressableScale
              key={id}
              haptic="select"
              onPress={() => setKind(id)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              style={[styles.kind, { backgroundColor: on ? c.primary : c.surface }, !on && shadow("card", c.shadow)]}
            >
              <Icon size={18} color={on ? c.onPrimary : c.text} strokeWidth={2.4} />
              <Text variant="bodyStrong" style={{ color: on ? c.onPrimary : c.text, fontSize: 15 }}>
                {label}
              </Text>
            </PressableScale>
          );
        })}
      </View>

      <TextInput
        value={message}
        onChangeText={(t) => setMessage(t.slice(0, 2000))}
        multiline
        accessibilityLabel={tr("settings.message")}
        placeholder={kind === "bug" ? tr("settings.whatHappenedWhichScreenWere") : tr("settings.featuresYouWantThingsThat")}
        placeholderTextColor={c.textFaint}
        selectionColor={c.primary}
        cursorColor={c.primary}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.textarea, { backgroundColor: c.surface, color: c.text, borderColor: focused ? c.primary : c.line }]}
      />
      <Text variant="micro" color="textFaint" tabular style={{ alignSelf: "flex-end", marginTop: 6, marginRight: 8 }}>
        {message.length}/2000
      </Text>

      <View style={styles.attachRow}>
        {photo ? (
          <Animated.View entering={ZoomIn.springify().damping(12)} exiting={FadeOut.duration(dur.fast)} style={[styles.shot, shadow("card", c.shadow)]}>
            <PhotoImage photoRef={photo} style={StyleSheet.absoluteFill} />
            <PressableScale
              haptic="light"
              hitSlop={10}
              onPress={() => {
                void removeStoredPhoto(photo);
                setPhoto(null);
              }}
              accessibilityLabel={tr("settings.removeScreenshot")}
              style={styles.shotX}
            >
              <X size={14} color="#fff" strokeWidth={3} />
            </PressableScale>
          </Animated.View>
        ) : (
          <PressableScale onPress={() => void attach()} disabled={uploading} accessibilityLabel={tr("settings.attachAScreenshot")} style={[styles.attach, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
            {uploading ? (
              <Animated.View entering={FadeIn.duration(120)}>
                <ActivityIndicator size="small" color={c.primary} />
              </Animated.View>
            ) : (
              <ImagePlus size={18} color={c.text} strokeWidth={2.2} />
            )}
            <Text variant="callout" style={{ fontWeight: "700" }}>
              {uploading ? tr("settings.uploading") : tr("settings.attachAScreenshotOptional")}
            </Text>
          </PressableScale>
        )}
      </View>

      <Text variant="caption" color="textMuted" style={{ marginTop: 14, marginHorizontal: 6 }}>
        {tr("settings.wellIncludeTheAppVersion")}
      </Text>
      <Button title={tr("common.send")} busy={busy} disabled={!message.trim() || uploading} onPress={() => void send()} style={{ marginTop: 20 }} />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  kinds: { flexDirection: "row", gap: 10, marginTop: 16 },
  kind: { flex: 1, height: 50, borderRadius: radii.lg, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  textarea: {
    marginTop: 14,
    minHeight: 160,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    fontSize: 16,
    lineHeight: 23,
    textAlignVertical: "top",
    ...Platform.select({ android: { includeFontPadding: false } }),
  },
  attachRow: { flexDirection: "row", marginTop: 8 },
  attach: { height: 48, paddingHorizontal: 16, borderRadius: radii.lg, flexDirection: "row", alignItems: "center", gap: 8 },
  shot: { width: 76, height: 76, borderRadius: radii.md, overflow: "hidden" },
  shotX: { position: "absolute", top: 5, right: 5, width: 22, height: 22, borderRadius: 11, backgroundColor: "rgba(23,35,49,0.6)", alignItems: "center", justifyContent: "center" },
  thanks: { alignItems: "center", marginTop: 60 },
});
