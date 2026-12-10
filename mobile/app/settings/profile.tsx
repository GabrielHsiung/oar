import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { Camera, Check, ImageOff } from "lucide-react-native";
import type { AvatarTone } from "@paipai/core/types";
import { useMe } from "@/features/settings/hooks";
import { ConfirmSheet } from "@/features/settings/sheets";
import { goBack, Group, Row, SettingsPage } from "@/features/settings/ui";
import { pickImage, removeStoredPhoto, uploadAvatar } from "@/features/settings/upload";
import { haptics } from "@/lib/haptics";
import { avatarTones, palette, radii, shadow, useTheme } from "@/theme";
import { spring } from "@/theme/motion";
import { Avatar } from "@/ui/Avatar";
import { Button } from "@/ui/Button";
import { PressableScale } from "@/ui/PressableScale";
import { Sheet } from "@/ui/Sheet";
import { Skeleton } from "@/ui/Skeleton";
import { Text } from "@/ui/Text";
import { TextField } from "@/ui/TextField";
import { useToast } from "@/ui/Toast";
import { localized, tr, useT } from "@/i18n";

const MAX_NAME = 30;
const MAX_BIO = 80;
const TONES: { tone: AvatarTone; label: string }[] = localized(() => [
  { tone: "sea", label: tr("settings.ocean") },
  { tone: "leaf", label: tr("settings.leaf") },
  { tone: "sun", label: tr("settings.sunshine") },
  { tone: "coral", label: tr("settings.coral") },
  { tone: "sand", label: tr("settings.sand") },
]);
const SWATCH: Record<AvatarTone, string> = { sea: palette.sea400, leaf: palette.leaf500, sun: palette.sun400, coral: palette.coral400, sand: palette.sand300 };

/** 編輯個人資料：頭像（相簿選照片→正方形→上傳）、名字、一句話、頭像顏色；有改才能儲存 */
export default function ProfileScreen() {
  const { tr } = useT();
  const { c } = useTheme();
  const toast = useToast();
  const { me, actions } = useMe();
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [tone, setTone] = useState<AvatarTone>("sea");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [photoMenu, setPhotoMenu] = useState(false);
  const [leave, setLeave] = useState(false);

  useEffect(() => {
    if (!me || loaded) return;
    setName(me.displayName);
    setBio(me.bio);
    setTone(me.avatarTone);
    setLoaded(true);
  }, [me, loaded]);

  const trimmedName = name.trim();
  const trimmedBio = bio.trim();
  const nameError = trimmedName.length === 0 ? tr("settings.yourNameCantBeEmpty") : [...trimmedName].length > MAX_NAME ? tr("settings.upToCharacters", { MAX_NAME }) : null;
  const bioError = [...trimmedBio].length > MAX_BIO ? tr("settings.upToCharacters2", { MAX_BIO }) : null;
  const dirty = !!me && loaded && (trimmedName !== me.displayName || trimmedBio !== me.bio || tone !== me.avatarTone);
  const canSave = dirty && !nameError && !bioError;

  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const save = () => {
    if (!canSave) {
      if (nameError || bioError) {
        haptics.warning();
        shake.value = withSequence(withTiming(-8, { duration: 50 }), withTiming(8, { duration: 50 }), withTiming(-5, { duration: 50 }), withSpring(0, spring.snappy));
      }
      return;
    }
    const r = actions.updateProfile({ displayName: trimmedName, bio: trimmedBio, avatarTone: tone });
    if (!r.ok) {
      haptics.warning();
      return toast(r.error);
    }
    haptics.success();
    toast(tr("settings.saved"));
    goBack();
  };

  const choosePhoto = async () => {
    if (!me) return;
    setPhotoMenu(false);
    const picked = await pickImage(true);
    if (!picked.ok) {
      if (picked.error) toast(picked.error);
      return;
    }
    setBusy(true);
    try {
      const old = me.avatarPhoto;
      const ref = await uploadAvatar(picked, me.id);
      const r = actions.updateProfile({ avatarPhoto: ref });
      if (!r.ok) {
        void removeStoredPhoto(ref);
        haptics.warning();
        toast(r.error);
        return;
      }
      if (old?.startsWith(`sb:avatars/${me.id}/`)) void removeStoredPhoto(old);
      haptics.success();
      toast(tr("settings.avatarUpdated"));
    } catch (e) {
      haptics.warning();
      toast(e instanceof Error ? e.message : tr("settings.theAvatarDidntUploadPlease"));
    } finally {
      setBusy(false);
    }
  };

  const removePhoto = () => {
    if (!me) return;
    setPhotoMenu(false);
    const old = me.avatarPhoto;
    const r = actions.updateProfile({ avatarPhoto: null });
    if (!r.ok) return toast(r.error);
    if (old?.startsWith(`sb:avatars/${me.id}/`)) void removeStoredPhoto(old);
    toast(tr("settings.photoRemoved"));
  };

  const preview = useMemo(() => (me ? { ...me, displayName: trimmedName || me.displayName, avatarTone: tone } : null), [me, trimmedName, tone]);

  return (
    <SettingsPage
      title={tr("settings.profile")}
      right={
        <PressableScale onPress={save} disabled={!canSave} haptic={false} accessibilityLabel={tr("common.save")} style={[styles.saveChip, { backgroundColor: canSave ? c.primary : c.surfaceMuted }]}>
          <Text variant="caption" style={{ color: canSave ? c.onPrimary : c.textFaint, fontWeight: "800" }}>
            {tr("common.save")}
          </Text>
        </PressableScale>
      }
    >
      {/* 頭像 */}
      <View style={styles.avatarWrap}>
        {preview ? (
          <PressableScale onPress={() => setPhotoMenu(true)} disabled={busy} scaleTo={0.94} accessibilityLabel={tr("settings.changeAvatar")} style={{ opacity: 1 }}>
            <View style={[styles.avatarRing, { backgroundColor: c.surface }, shadow("float", c.shadow)]}>
              <Avatar profile={preview} size={112} />
              {busy && (
                <Animated.View entering={FadeIn.duration(160)} style={[StyleSheet.absoluteFill, styles.avatarBusy]}>
                  <ActivityIndicator color="#fff" size="large" />
                </Animated.View>
              )}
            </View>
            <View style={[styles.cameraBadge, { backgroundColor: c.primary, borderColor: c.bg }]}>
              <Camera size={18} color="#fff" strokeWidth={2.4} />
            </View>
          </PressableScale>
        ) : (
          <Skeleton width={124} height={124} radius={62} />
        )}
        <Text variant="caption" color="textMuted" style={{ marginTop: 12 }}>
          {busy ? tr("settings.uploading") : tr("settings.tapYourAvatarToChange")}
        </Text>
      </View>

      <Animated.View style={shakeStyle}>
        <Field label={tr("settings.name")} count={[...trimmedName].length} max={MAX_NAME} error={loaded ? nameError : null}>
          <TextField
            value={name}
            onChangeText={setName}
            placeholder={tr("settings.whatShouldEveryoneCallYou")}
            maxLength={MAX_NAME + 10}
            autoComplete="nickname"
            returnKeyType="done"
            invalid={loaded && !!nameError}
            editable={loaded}
          />
        </Field>

        <Field label={tr("settings.bio")} count={[...trimmedBio].length} max={MAX_BIO} error={bioError}>
          <TextField
            value={bio}
            onChangeText={setBio}
            placeholder={tr("settings.eGOneStepAt")}
            maxLength={MAX_BIO + 10}
            returnKeyType="done"
            invalid={!!bioError}
            editable={loaded}
          />
        </Field>
      </Animated.View>

      <Text variant="caption" color="textMuted" style={styles.label}>
        {tr("settings.avatarColor")}
      </Text>
      <View style={[styles.tones, { backgroundColor: c.surface }, shadow("card", c.shadow)]} accessibilityRole="radiogroup" accessibilityLabel={tr("settings.avatarColor")}>
        {TONES.map((t) => {
          const on = t.tone === tone;
          return (
            <PressableScale
              key={t.tone}
              haptic="select"
              scaleTo={0.88}
              onPress={() => setTone(t.tone)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={t.label}
              style={[styles.swatch, { backgroundColor: SWATCH[t.tone] }, on && { borderWidth: 4, borderColor: avatarTones[t.tone].bg, transform: [{ scale: 1.08 }] }]}
            >
              {on && <Check size={22} color={t.tone === "sand" ? palette.ink900 : "#fff"} strokeWidth={3} />}
            </PressableScale>
          );
        })}
      </View>
      <Text variant="caption" color="textMuted" style={{ marginTop: 8, marginLeft: 16 }}>
        {tr("settings.withoutAPhotoYourAvatar")}
      </Text>

      <Button title={tr("common.save")} onPress={save} disabled={!canSave} style={{ marginTop: 28 }} />
      {dirty && (
        <Button title={tr("settings.neverMind")} variant="ghost" onPress={() => setLeave(true)} style={{ marginTop: 6 }} />
      )}

      {/* 換照片 */}
      <Sheet open={photoMenu} onClose={() => setPhotoMenu(false)}>
        <Text variant="headline" align="center">
          {tr("settings.avatar")}
        </Text>
        <Group style={{ marginTop: 14 }}>
          <Row icon={Camera} title={tr("settings.pickOneFromYourLibrary")} onPress={() => void choosePhoto()} />
          {me?.avatarPhoto ? <Row icon={ImageOff} iconColor={palette.coral400} title={tr("settings.removePhoto")} tone="danger" onPress={removePhoto} chevron={false} /> : null}
        </Group>
        <Button title={tr("settings.cancel")} variant="ghost" onPress={() => setPhotoMenu(false)} style={{ marginTop: 10 }} />
      </Sheet>

      <ConfirmSheet
        open={leave}
        onClose={() => setLeave(false)}
        mood="sleepy"
        title={tr("settings.leaveWithoutSaving")}
        body={tr("settings.yourChangesToTheName")}
        confirmLabel={tr("settings.dontSave")}
        cancelLabel={tr("settings.keepEditing")}
        onConfirm={() => {
          setLeave(false);
          goBack();
        }}
      />
    </SettingsPage>
  );
}

function Field({ label, count, max, error, children }: { label: string; count: number; max: number; error: string | null; children: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ marginTop: 22 }}>
      <View style={styles.fieldHead}>
        <Text variant="caption" color="textMuted" style={{ fontWeight: "600" }}>
          {label}
        </Text>
        <Text variant="micro" tabular style={{ color: count > max ? c.danger : c.textFaint }}>
          {count}/{max}
        </Text>
      </View>
      {children}
      {error ? (
        <Text variant="caption" style={{ color: c.danger, marginTop: 6, marginLeft: 16 }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  saveChip: { height: 34, paddingHorizontal: 14, borderRadius: radii.pill, alignItems: "center", justifyContent: "center" },
  avatarWrap: { alignItems: "center", marginTop: 12 },
  avatarRing: { width: 124, height: 124, borderRadius: 62, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarBusy: { backgroundColor: "rgba(23,35,49,0.45)", alignItems: "center", justifyContent: "center", borderRadius: 62 },
  cameraBadge: { position: "absolute", right: -2, bottom: -2, width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", borderWidth: 4 },
  fieldHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginHorizontal: 16, marginBottom: 7 },
  label: { marginTop: 22, marginLeft: 16, marginBottom: 7, fontWeight: "600" },
  tones: { flexDirection: "row", justifyContent: "space-between", padding: 14, borderRadius: radii.lg },
  swatch: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
});
