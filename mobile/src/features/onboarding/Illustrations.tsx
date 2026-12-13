/**
 * 介紹頁的插畫（網頁首頁 src/app/page.tsx 的拍立得＋泡泡，加上 App 的海豹）。
 * 全部用 View／SVG 畫，不放圖檔；漂浮動畫在 UI 執行緒，減少動態時靜止。
 */
import { memo, useEffect, type ReactNode } from "react";
import { StyleSheet, Text as RNText, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import type { CoverKey } from "@paipai/core/types";
import { CoverIllustration } from "@/features/room/CoverArt";
import { RowingScene } from "@/features/timer/RowingScene";
import { palette, radii, shadow } from "@/theme";
import { Mascot } from "@/ui/Mascot";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";

/** 上下輕輕飄（每個東西錯開，不同步） */
function Float({ children, delay = 0, amp = 6, style }: { children: ReactNode; delay?: number; amp?: number; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const y = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    const e = Easing.inOut(Easing.sin);
    y.value = withDelay(delay, withRepeat(withSequence(withTiming(-amp, { duration: 1700, easing: e }), withTiming(0, { duration: 1700, easing: e })), -1));
    return () => cancelAnimation(y);
  }, [reduce, delay, amp, y]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

function Polaroid({ cover, who, tone, caption, width, rotate }: { cover: CoverKey; who: string; tone: string; caption: string; width: number; rotate: number }) {
  return (
    <View style={[styles.polaroid, { width, transform: [{ rotate: `${rotate}deg` }] }, shadow("float", palette.sea700)]}>
      <View style={[styles.photo, { height: width - 16 }]}>
        <CoverIllustration cover={cover} iconSize={width * 0.28} />
        <View style={styles.who}>
          <View style={[styles.whoDot, { backgroundColor: tone }]}>
            <RNText style={styles.whoInitial}>{Array.from(who)[0]}</RNText>
          </View>
          <Text variant="micro" style={{ color: palette.ink900, fontWeight: "800" }}>
            {who}
          </Text>
        </View>
        <View style={styles.caption}>
          <Text variant="micro" numberOfLines={1} align="center" style={{ color: palette.white, fontWeight: "800", fontSize: 12 }}>
            {caption}
          </Text>
        </View>
      </View>
    </View>
  );
}

function Bubble({ children, style, tone = "white" }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: "white" | "sun" }) {
  return (
    <View style={[styles.bubble, tone === "sun" && { backgroundColor: palette.sun100 }, shadow("float", palette.sea700), style]}>
      {typeof children === "string" ? (
        <Text variant="callout" style={{ fontWeight: "800", color: tone === "sun" ? palette.sun700 : palette.ink900 }}>
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

/** 1：兩張拍立得＋表情泡泡＋拍手的海豹 */
export const HeroArt = memo(function HeroArt({ width }: { width: number }) {
  const { tr } = useT();
  const w = Math.min(width, 360);
  return (
    <View style={{ width: w, height: w * 0.95 }}>
      <Float delay={0} style={{ position: "absolute", left: 0, top: 6 }}>
        <Polaroid cover="mountain" who={tr("onboarding.heroWho")} tone={palette.leaf100} caption={tr("onboarding.heroCap1")} width={w * 0.56} rotate={-8} />
      </Float>
      <Float delay={600} style={{ position: "absolute", right: 0, top: w * 0.26 }}>
        <Polaroid cover="book" who={tr("onboarding.heroWho2")} tone={palette.coral100} caption={tr("onboarding.heroCap2")} width={w * 0.58} rotate={5} />
      </Float>
      <Float delay={300} amp={8} style={{ position: "absolute", right: w * 0.06, top: 0 }}>
        <Bubble>❤️ 5</Bubble>
      </Float>
      <Float delay={900} amp={8} style={{ position: "absolute", left: w * 0.04, top: w * 0.58 }}>
        <Bubble>🔥👏</Bubble>
      </Float>
      <Float delay={1200} amp={5} style={{ position: "absolute", right: w * 0.02, bottom: 0 }}>
        <Bubble tone="sun">{tr("onboarding.heroTrip")}</Bubble>
      </Float>
      <View style={{ position: "absolute", left: w * 0.3, bottom: -6 }}>
        <Mascot mood="clap" size={w * 0.3} />
      </View>
    </View>
  );
});

/** 2：相機方框裡的計時（海豹划船＋經過時間＋出發照拍立得）＋黃色快門「出發」 */
export const TimerArt = memo(function TimerArt({ width }: { width: number }) {
  const { tr } = useT();
  const w = Math.min(width * 0.78, 300);
  return (
    <View style={{ alignItems: "center" }}>
      <View style={[styles.frame, { width: w, height: w }, shadow("float", palette.sea700)]}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: palette.sea100 }]} />
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
          <RowingScene width={w} running />
        </View>
        <View style={styles.timerCenter}>
          <Text variant="caption" style={{ color: palette.sea700, fontWeight: "800" }}>
            {tr("onboarding.timerTask")}
          </Text>
          <Text tabular style={{ fontSize: w * 0.17, lineHeight: w * 0.2, fontWeight: "900", color: palette.ink900, letterSpacing: -1 }}>
            12:34
          </Text>
        </View>
        <Float delay={200} amp={4} style={{ position: "absolute", left: 12, top: 12 }}>
          <View style={[styles.mini, { transform: [{ rotate: "-6deg" }] }, shadow("float", "#000")]}>
            <View style={{ flex: 1, borderRadius: 6, overflow: "hidden" }}>
              <CoverIllustration cover="book" iconSize={22} />
            </View>
          </View>
        </Float>
      </View>
      <View style={[styles.shutterRing, shadow("card", palette.sun700)]}>
        <View style={styles.shutterInner}>
          <Mascot mood="happy" size={44} />
        </View>
      </View>
      <View style={styles.modeTag}>
        <Text variant="micro" style={{ color: palette.ink900, fontWeight: "800" }}>
          {tr("common.setOff")}
        </Text>
      </View>
    </View>
  );
});

function RoomCard({ cover, name, streak, rotate, width, avatars }: { cover: CoverKey; name: string; streak: number; rotate: number; width: number; avatars: string[] }) {
  return (
    <View style={[styles.polaroid, { width, transform: [{ rotate: `${rotate}deg` }], paddingBottom: 12 }, shadow("float", palette.sea700)]}>
      <View style={[styles.photo, { height: width * 0.82 }]}>
        <CoverIllustration cover={cover} iconSize={width * 0.3} />
        <View style={styles.streak}>
          <Text variant="micro" style={{ color: palette.sun700, fontWeight: "900" }}>
            🔥 {streak}
          </Text>
        </View>
      </View>
      <View style={styles.tape} />
      <Text variant="callout" numberOfLines={1} style={{ fontWeight: "800", marginTop: 8, color: palette.ink900 }}>
        {name}
      </Text>
      <View style={{ flexDirection: "row", marginTop: 6 }}>
        {avatars.map((bg, i) => (
          <View key={i} style={[styles.av, { backgroundColor: bg, marginLeft: i ? -6 : 0 }]} />
        ))}
      </View>
    </View>
  );
}

/** 3：旅程牆（歪歪的拍立得、🔥 連續天數）＋揮手的海豹 */
export const RoomsArt = memo(function RoomsArt({ width }: { width: number }) {
  const { tr } = useT();
  const w = Math.min(width, 360);
  const card = w * 0.46;
  return (
    <View style={{ width: w, height: w * 0.92 }}>
      <Float delay={0} style={{ position: "absolute", left: w * 0.02, top: 8 }}>
        <RoomCard cover="run" name={tr("onboarding.room1")} streak={12} rotate={-5} width={card} avatars={[palette.leaf300, palette.sun400, palette.sea300]} />
      </Float>
      <Float delay={700} style={{ position: "absolute", right: w * 0.02, top: w * 0.16 }}>
        <RoomCard cover="book" name={tr("onboarding.room2")} streak={30} rotate={4} width={card} avatars={[palette.coral400, palette.sea400]} />
      </Float>
      <View style={{ position: "absolute", left: w * 0.33, bottom: -4 }}>
        <Mascot mood="wave" size={w * 0.3} />
      </View>
    </View>
  );
});

/** 小頭像（字＋底色；有限時動態時外面一圈黃環） */
function Face({ who, tone, size, ring }: { who: string; tone: string; size: number; ring?: boolean }) {
  const inner = (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tone, alignItems: "center", justifyContent: "center" }}>
      <RNText style={{ fontSize: size * 0.45, fontWeight: "800", color: palette.ink700 }}>{Array.from(who)[0]}</RNText>
    </View>
  );
  if (!ring) return inner;
  return <View style={{ padding: 2, borderRadius: size, borderWidth: 2, borderColor: palette.sun400, backgroundColor: palette.white }}>{inner}</View>;
}

/** 4：朋友的貼文拍立得（愛心＋留言）＋飄起來的表情＋「叩叩」泡泡＋拍手的海豹 */
export const CheerArt = memo(function CheerArt({ width }: { width: number }) {
  const { tr } = useT();
  const w = Math.min(width, 360);
  const card = w * 0.6;
  const photo = card - 16;
  return (
    <View style={{ width: w, height: w * 0.95 }}>
      {/* 朋友的貼文：頭列 → 照片 → ❤️ 💬 😊 */}
      <Float delay={0} amp={5} style={{ position: "absolute", left: w * 0.04, top: 10 }}>
        <View style={[styles.post, { width: card, transform: [{ rotate: "-5deg" }] }, shadow("float", palette.sea700)]}>
          <View style={styles.postHead}>
            <Face who={tr("onboarding.cheerWho")} tone={palette.leaf100} size={22} ring />
            <Text variant="micro" numberOfLines={1} style={{ color: palette.ink900, fontWeight: "800", flex: 1 }}>
              {tr("onboarding.cheerWho")}
            </Text>
          </View>
          <View style={[styles.photo, { height: photo * 0.86 }]}>
            <CoverIllustration cover="run" iconSize={photo * 0.26} />
            <View style={styles.caption}>
              <Text variant="micro" numberOfLines={1} align="center" style={{ color: palette.white, fontWeight: "800", fontSize: 12 }}>
                {tr("onboarding.cheerCap")}
              </Text>
            </View>
          </View>
          <View style={styles.postActions}>
            <RNText style={styles.postIcon}>❤️</RNText>
            <RNText style={styles.postIcon}>💬</RNText>
            <RNText style={styles.postIcon}>😊</RNText>
            <View style={{ flex: 1 }} />
            <Text variant="micro" tabular style={{ color: palette.coral700, fontWeight: "800" }}>
              ❤️ 12
            </Text>
          </View>
        </View>
      </Float>

      {/* 表情一顆顆飄起來 */}
      <Float delay={300} amp={9} style={{ position: "absolute", right: w * 0.05, top: 0 }}>
        <Bubble>❤️ 🔥 👏</Bubble>
      </Float>
      <Float delay={700} amp={12} style={{ position: "absolute", right: w * 0.3, top: w * 0.13 }}>
        <RNText style={{ fontSize: 26 }}>❤️</RNText>
      </Float>

      {/* 朋友的留言 */}
      <Float delay={500} amp={6} style={{ position: "absolute", right: 0, top: w * 0.27, maxWidth: w * 0.5 }}>
        <View style={[styles.comment, shadow("float", palette.sea700)]}>
          <Face who={tr("onboarding.cheerFrom")} tone={palette.coral100} size={24} />
          <Text variant="caption" numberOfLines={2} style={{ color: palette.ink900, fontWeight: "700", flexShrink: 1 }}>
            {tr("onboarding.cheerComment")}
          </Text>
        </View>
        <View style={styles.commentTail} />
      </Float>

      {/* 叩叩：海豹敲一下還沒拍的朋友 */}
      <Float delay={1000} amp={6} style={{ position: "absolute", left: w * 0.08, bottom: w * 0.06 }}>
        <Bubble tone="sun">{tr("onboarding.knock")}</Bubble>
      </Float>
      <View style={{ position: "absolute", right: w * 0.06, bottom: -6 }}>
        <Mascot mood="clap" size={w * 0.3} />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  polaroid: { backgroundColor: "#fffdf8", borderRadius: 24, padding: 8 },
  photo: { borderRadius: 18, overflow: "hidden" },
  who: { position: "absolute", left: 8, top: 8, flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "rgba(255,255,255,0.92)", borderRadius: radii.pill, paddingVertical: 2, paddingLeft: 2, paddingRight: 9 },
  whoDot: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  whoInitial: { fontSize: 11, fontWeight: "800", color: palette.ink700 },
  caption: { position: "absolute", left: 8, right: 8, bottom: 8, backgroundColor: "rgba(23,35,49,0.55)", borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6 },
  bubble: { backgroundColor: palette.white, borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 8 },
  frame: { borderRadius: 32, overflow: "hidden" },
  timerCenter: { position: "absolute", left: 0, right: 0, top: "18%", alignItems: "center" },
  mini: { width: 58, height: 66, backgroundColor: "#fffdf8", borderRadius: 9, padding: 4, paddingBottom: 10 },
  shutterRing: { marginTop: -34, width: 78, height: 78, borderRadius: 39, borderWidth: 5, borderColor: palette.sun400, backgroundColor: palette.mist, padding: 4 },
  shutterInner: { flex: 1, borderRadius: 40, backgroundColor: palette.white, alignItems: "center", justifyContent: "center" },
  modeTag: { marginTop: 8, backgroundColor: palette.sun400, borderRadius: radii.pill, paddingHorizontal: 12, paddingVertical: 4 },
  streak: { position: "absolute", right: 8, top: 8, backgroundColor: palette.sun100, borderRadius: radii.pill, paddingHorizontal: 8, paddingVertical: 3 },
  tape: { position: "absolute", top: -8, alignSelf: "center", left: "35%", width: "30%", height: 18, backgroundColor: "rgba(255,214,90,0.7)", transform: [{ rotate: "-3deg" }] },
  av: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: "#fffdf8" },
  post: { backgroundColor: "#fffdf8", borderRadius: 22, padding: 8 },
  postHead: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 2, paddingBottom: 6 },
  postActions: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 4, paddingTop: 8, paddingBottom: 2 },
  postIcon: { fontSize: 16 },
  comment: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: palette.white, borderRadius: 18, paddingVertical: 8, paddingLeft: 8, paddingRight: 12 },
  commentTail: { position: "absolute", left: 18, bottom: -5, width: 12, height: 12, backgroundColor: palette.white, transform: [{ rotate: "45deg" }] },
});
