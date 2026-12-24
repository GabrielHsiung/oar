import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { Check, Lock, Sparkles } from "lucide-react-native";
import { formatDateShort, todayKey } from "@paipai/core/dates";
import { framesFor, getFrame, isFrameId, type FrameId } from "@paipai/core/frames";
import { snapFeed } from "@paipai/core/selectors";
import { PlusSheet } from "@/features/plus/PlusSheet";
import { ThemeArt } from "@/features/plus/themes";
import { useMe, usePlan } from "@/features/settings/hooks";
import { SettingsPage } from "@/features/settings/ui";
import { PhotoFrame } from "@/features/social/PhotoFrame";
import { PhotoImage } from "@/features/social/PhotoImage";
import { haptics } from "@/lib/haptics";
import { palette, radii, shadow, space, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { Button } from "@/ui/Button";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { useT } from "@/i18n";

/** 預覽用的照片：我最近的一張 → 朋友最近的一張 → 夕陽插畫 */
function Sample({ photo }: { photo: string | null }) {
  if (photo) return <PhotoImage photoRef={photo} style={StyleSheet.absoluteFill} priority="high" />;
  return <ThemeArt theme="sunset" style={StyleSheet.absoluteFill} />;
}

/**
 * 設定 › 我的相框（Plus）：上面大預覽（切換時 crossfade），下面 3 欄相框卡。
 * Plus：選好按「使用這個相框」；免費版：一樣可以點來預覽（格子有小鎖），主按鈕變「升級 Plus 使用」。
 */
export default function FrameScreen() {
  const { tr } = useT();
  const { c } = useTheme();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const { state, me, actions } = useMe();
  const { isPlus } = usePlan();
  const saved: FrameId | null = isFrameId(me?.frame) ? me.frame : null;
  const [preview, setPreview] = useState<FrameId | null>(null);
  const [touched, setTouched] = useState(false);
  const [plusOpen, setPlusOpen] = useState(false);

  // 一開始：Plus 看到自己正在用的；免費版先看「拍立得」
  useEffect(() => {
    if (!touched && me) setPreview(isPlus ? saved : "polaroid");
  }, [touched, me, isPlus, saved]);

  const sample = useMemo(() => {
    if (!state) return null;
    const feed = snapFeed(state);
    return (feed.find((p) => p.userId === state.currentUserId) ?? feed[0])?.photo ?? null;
  }, [state]);

  const info = getFrame(preview);
  const inUse = isPlus && preview === saved;
  const big = Math.min(width - space.page * 2 - 24, 380);
  const cell = Math.floor((width - space.page * 2 - 12 * 2) / 3);
  const date = formatDateShort(todayKey());

  const choose = (id: FrameId | null) => {
    setTouched(true);
    setPreview(id);
  };

  const apply = () => {
    if (!isPlus) {
      haptics.light();
      return setPlusOpen(true);
    }
    const r = actions.updateProfile({ frame: preview });
    if (!r.ok) {
      haptics.warning();
      return toast(r.error);
    }
    haptics.success();
    toast(preview ? tr("settings.switchedTo", { name: info?.name }) : tr("settings.frameRemoved"));
  };

  return (
    <SettingsPage title={tr("common.myPhotoFrame")}>
      {/* 大預覽 */}
      <View style={[styles.big, { width: big, height: big, backgroundColor: c.surfaceMuted }, shadow("float", c.shadow)]}>
        <Sample photo={sample} />
        <Animated.View key={preview ?? "none"} entering={FadeIn.duration(dur.base)} exiting={FadeOut.duration(dur.base)} style={StyleSheet.absoluteFill} pointerEvents="none">
          <PhotoFrame frame={preview} date={date} />
        </Animated.View>
      </View>

      <View style={styles.caption}>
        <View style={styles.nameRow}>
          <Text variant="headline">{info?.name ?? tr("settings.noFrame")}</Text>
          {info && !isPlus ? <PlusChip /> : null}
        </View>
        <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 2 }}>
          {info?.line ?? tr("settings.photosStayJustAsThey")}
        </Text>
      </View>

      {/* 選項 */}
      <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel={tr("common.myPhotoFrame")}>
        <Swatch size={cell} label={tr("settings.none")} selected={preview === null} onPress={() => choose(null)}>
          <Sample photo={sample} />
        </Swatch>
        {framesFor().map((f) => (
          <Swatch key={f.id} size={cell} label={f.name} selected={preview === f.id} locked={!isPlus} onPress={() => choose(f.id)}>
            <Sample photo={sample} />
            <PhotoFrame frame={f.id} />
          </Swatch>
        ))}
      </View>

      {inUse ? (
        <View style={[styles.inUse, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
          <Check size={18} color={c.success} strokeWidth={3} />
          <Text variant="bodyStrong" style={{ color: c.success }}>
            {preview ? tr("settings.inUse") : tr("settings.noFrameInUseRight")}
          </Text>
        </View>
      ) : isPlus ? (
        <Button title={preview ? tr("settings.useThisFrame") : tr("settings.noFrame")} onPress={apply} style={{ marginTop: 26 }} />
      ) : (
        <Button title={tr("settings.upgradeToPlusToUse")} variant="sun" icon={<Sparkles size={18} color={palette.ink900} />} onPress={apply} style={{ marginTop: 26 }} />
      )}
      <Text variant="caption" color="textMuted" align="center" style={{ marginTop: 12, marginHorizontal: 12 }}>
        {tr("settings.onceYouPickOneFriends")}
      </Text>

      <PlusSheet
        open={plusOpen}
        onClose={() => setPlusOpen(false)}
        title={tr("common.myPhotoFrame")}
        art={
          <View style={[styles.sheetArt, shadow("card", c.shadow)]}>
            <Sample photo={sample} />
            <PhotoFrame frame={preview ?? "polaroid"} date={date} />
          </View>
        }
      >
        {tr("settings.upgradeToPlusAndFriends", { v: info ? tr("settings.isAPlusFrame", { name: info.name }) : "" })}</PlusSheet>
    </SettingsPage>
  );
}

function PlusChip() {
  return (
    <View style={styles.plusChip}>
      <Sparkles size={11} color={palette.ink900} strokeWidth={2.8} />
      <Text variant="micro" style={{ color: palette.ink900 }}>
        Plus
      </Text>
    </View>
  );
}

function Swatch({
  size,
  label,
  selected,
  locked,
  onPress,
  children,
}: {
  size: number;
  label: string;
  selected: boolean;
  locked?: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      haptic="select"
      scaleTo={0.94}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={locked ? tr("settings.plus", { label }) : label}
      style={{ width: size }}
    >
      <View style={[styles.swatchRing, { borderColor: selected ? c.primary : "transparent" }]}>
        <View style={[styles.swatch, { backgroundColor: c.surfaceMuted }, shadow("card", c.shadow)]}>
          {children}
          {locked ? (
            <View style={styles.lock}>
              <Lock size={10} color="#fff" strokeWidth={2.8} />
            </View>
          ) : null}
        </View>
      </View>
      <Text variant="caption" align="center" numberOfLines={1} style={{ marginTop: 6, fontWeight: "700", color: selected ? c.primaryPressed : c.text }}>
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  big: { alignSelf: "center", marginTop: 16, borderRadius: 28, overflow: "hidden" },
  caption: { alignItems: "center", marginTop: 16 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  plusChip: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: palette.sun400, paddingHorizontal: 8, height: 20, borderRadius: 10 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 22 },
  swatchRing: { borderWidth: 3, borderRadius: radii.lg + 3, padding: 2 },
  swatch: { aspectRatio: 1, borderRadius: radii.lg - 2, overflow: "hidden" },
  lock: { position: "absolute", right: 6, bottom: 6, width: 20, height: 20, borderRadius: 10, backgroundColor: "rgba(23,35,49,0.6)", alignItems: "center", justifyContent: "center" },
  inUse: { marginTop: 26, height: 56, borderRadius: radii.lg, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  sheetArt: { width: 150, height: 150, borderRadius: 24, overflow: "hidden" },
});
