import { memo, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import type { Profile } from "@paipai/core/types";
import { palette, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { Avatar } from "@/ui/Avatar";
import { PhotoImage } from "@/features/social/PhotoImage";
import type { RingState } from "./useFriends";

/**
 * 限時動態頭像環（RN-UX §4 AvatarRing）：
 * - new：sun → sea 漸層環（有沒看過的照片）
 * - live：coral 環＋脈動紅點（1.6s 一次；正在計時）
 * - seen：淡灰環（都看過了）
 * - none：虛線 ink-300（今天還沒拍 → 點了開 PokeSheet）
 * 環狀態改變時淡入（dur.fast），位置不動。
 */
export const AvatarRing = memo(function AvatarRing({
  profile,
  ring,
  size = 56,
  photo,
  bg,
}: {
  profile: Pick<Profile, "displayName" | "avatarTone" | "avatarPhoto"> | null | undefined;
  ring: RingState;
  size?: number;
  /** 顯示照片代替頭像（「我」今天拍過顯示最新照） */
  photo?: string | null;
  /** 環和頭像之間那一圈的底色（放在深色相機頁時傳相機底色） */
  bg?: string;
}) {
  const { c } = useTheme();
  const stroke = size >= 52 ? 3 : 2.5;
  const gap = 2.5;
  const inner = size - (stroke + gap) * 2;
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View key={ring} entering={FadeIn.duration(dur.fast)} style={StyleSheet.absoluteFill}>
        {ring === "new" ? (
          <LinearGradient colors={[palette.sun400, palette.sea400, palette.sea500]} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={[StyleSheet.absoluteFill, styles.center, { borderRadius: size / 2 }]}>
            <View style={{ width: size - stroke * 2, height: size - stroke * 2, borderRadius: size / 2, backgroundColor: bg ?? c.bg }} />
          </LinearGradient>
        ) : (
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                borderRadius: size / 2,
                borderWidth: ring === "seen" ? 1.5 : stroke,
                borderColor: ring === "live" ? palette.coral400 : ring === "seen" ? palette.ink300 : palette.ink300,
                borderStyle: ring === "none" ? "dashed" : "solid",
              },
            ]}
          />
        )}
      </Animated.View>
      <View style={[styles.innerWrap, { padding: stroke + gap }]}>
        <View style={{ width: inner, height: inner, borderRadius: inner / 2, overflow: "hidden", backgroundColor: palette.white }}>
          {photo ? <PhotoImage photoRef={photo} tone={profile?.avatarTone} style={StyleSheet.absoluteFill} /> : <Avatar profile={profile} size={inner} />}
        </View>
      </View>
      {ring === "live" && <LiveDot size={size} />}
    </View>
  );
});

function LiveDot({ size }: { size: number }) {
  const reduce = useReducedMotion();
  const s = useSharedValue(1);
  useEffect(() => {
    if (reduce) return;
    s.value = withRepeat(withSequence(withTiming(1.35, { duration: 500, easing: Easing.out(Easing.quad) }), withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) })), -1, false);
  }, [reduce, s]);
  const halo = useAnimatedStyle(() => ({ transform: [{ scale: s.value }], opacity: 1.6 - s.value }));
  const d = Math.max(12, size * 0.24);
  return (
    <View style={[styles.dotWrap, { width: d, height: d, right: 0, bottom: 0 }]} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: d / 2, backgroundColor: palette.coral400 }, halo]} />
      <View style={[StyleSheet.absoluteFill, { borderRadius: d / 2, backgroundColor: palette.coral400, borderWidth: 2, borderColor: palette.white }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  innerWrap: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  dotWrap: { position: "absolute" },
  center: { alignItems: "center", justifyContent: "center" },
});
