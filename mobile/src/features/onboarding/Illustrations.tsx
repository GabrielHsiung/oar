/**
 * 介紹頁的插畫：第 1 頁是照片格子牆（照片在 assets/onboarding，可以直接換成真的照片，見 photos.ts）；
 * 其他頁是拍立得＋泡泡＋海豹（網頁首頁 src/app/page.tsx 的樣子）。漂浮／捲動動畫在 UI 執行緒，減少動態時靜止。
 */
import { memo, useEffect, type ReactNode } from "react";
import { StyleSheet, Text as RNText, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import type { CoverKey } from "@paipai/core/types";
import { CoverIllustration } from "@/features/room/CoverArt";
import { RowingScene } from "@/features/timer/RowingScene";
import { palette, radii, shadow } from "@/theme";
import { Mascot } from "@/ui/Mascot";
import { Text } from "@/ui/Text";
import { useT, type MessageKey } from "@/i18n";
import { ONBOARDING_PHOTOS, type OnboardingPhoto } from "./photos";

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

/* ───────────────────────── 1：照片格子牆 ───────────────────────── */

type WallCard = { photo: OnboardingPhoto; kind: "go" | "arrive"; text: MessageKey; who?: MessageKey; tone?: string; react?: string; tall?: boolean };

/** 三欄：出發／抵達交錯，像大家今天拍的瞬間（Locket／BeReal 的格子牆） */
const WALL: WallCard[][] = [
  [
    { photo: "coffee", kind: "go", text: "onboarding.wall1", who: "onboarding.wallWho1", tone: palette.leaf100, tall: true },
    { photo: "book", kind: "arrive", text: "onboarding.wall5", react: "❤️ 3" },
    { photo: "forest", kind: "go", text: "onboarding.wall7", who: "onboarding.wallWho7", tone: palette.sea100 },
  ],
  [
    { photo: "track", kind: "go", text: "onboarding.wall2", who: "onboarding.wallWho2", tone: palette.coral100 },
    { photo: "summit", kind: "arrive", text: "onboarding.wall3", react: "🔥 5", tall: true },
    { photo: "plant", kind: "arrive", text: "onboarding.wall8" },
  ],
  [
    { photo: "laptop", kind: "go", text: "onboarding.wall4", who: "onboarding.wallWho4", tone: palette.sun100, tall: true },
    { photo: "sunset", kind: "arrive", text: "onboarding.wall6", react: "👏 4" },
    { photo: "coffee", kind: "go", text: "onboarding.wall1", who: "onboarding.wallWho1", tone: palette.leaf100 },
  ],
];
const GAP = 8;

function WallTile({ card, width }: { card: WallCard; width: number }) {
  const { tr } = useT();
  const h = Math.round(width * (card.tall ? 1.3 : 1));
  const go = card.kind === "go";
  return (
    <View style={[styles.tile, { width, height: h }]}>
      <Image source={ONBOARDING_PHOTOS[card.photo]} alt="" style={StyleSheet.absoluteFill} contentFit="cover" transition={0} accessibilityIgnoresInvertColors />
      <LinearGradient colors={["rgba(0,0,0,0)", "rgba(0,0,0,0.32)"]} style={styles.tileShade} />
      {card.who && (
        <View style={styles.tileWho}>
          <View style={[styles.whoDot, { backgroundColor: card.tone ?? palette.sea100, width: 18, height: 18, borderRadius: 9 }]}>
            <RNText style={[styles.whoInitial, { fontSize: 9 }]}>{Array.from(tr(card.who))[0]}</RNText>
          </View>
          <Text variant="micro" numberOfLines={1} style={{ color: palette.ink900, fontWeight: "800", fontSize: 11 }}>
            {tr(card.who)}
          </Text>
        </View>
      )}
      {card.react && (
        <View style={styles.tileReact}>
          <RNText style={{ fontSize: 11, fontWeight: "800", color: palette.ink900 }}>{card.react}</RNText>
        </View>
      )}
      <View style={[styles.tileChip, { backgroundColor: go ? palette.sun400 : "rgba(255,255,255,0.94)" }]}>
        <RNText style={[styles.tileChipText, { color: go ? palette.ink900 : palette.sea700 }]} numberOfLines={1}>
          {go ? `${tr("onboarding.wallSetOff")} ${tr(card.text)}` : `${tr("onboarding.wallArrive")} · ${tr(card.text)}`}
        </RNText>
      </View>
    </View>
  );
}

/** 一欄：同一組卡片排兩次，慢慢捲（linear 無限循環；第二欄反方向）。減少動態時不動。 */
function WallColumn({ cards, width, duration, reverse, offset, active }: { cards: WallCard[]; width: number; duration: number; reverse?: boolean; offset: number; active: boolean }) {
  const reduce = useReducedMotion();
  const cycle = cards.reduce((acc, c) => acc + Math.round(width * (c.tall ? 1.3 : 1)) + GAP, 0);
  const t = useSharedValue(0);
  // 只在這一頁看得到時捲（省電；滑到別頁就停在原地，回來從那裡接著捲）
  useEffect(() => {
    if (reduce || !active) {
      cancelAnimation(t);
      return;
    }
    const cfg = { easing: Easing.linear, reduceMotion: ReduceMotion.Never };
    const cur = t.value;
    t.value = withSequence(
      withTiming(1, { duration: Math.max(1, duration * (1 - cur)), ...cfg }),
      withTiming(0, { duration: 0, ...cfg }),
      withRepeat(withTiming(1, { duration, ...cfg }), -1, false),
    );
    return () => cancelAnimation(t);
  }, [reduce, active, duration, t]);
  const a = useAnimatedStyle(() => {
    const p = (t.value + offset) % 1;
    return { transform: [{ translateY: reverse ? -cycle + p * cycle : -p * cycle }] };
  });
  return (
    <Animated.View style={[{ width, gap: GAP }, a]}>
      {[...cards, ...cards, ...cards].map((c, i) => (
        <WallTile key={i} card={c} width={width} />
      ))}
    </Animated.View>
  );
}

/** 1：照片格子牆（三欄慢慢捲）＋從上緣探頭的海豹（在牆後面，不壓到照片） */
export const HeroArt = memo(function HeroArt({ width, height, active = true }: { width: number; height: number; active?: boolean }) {
  const w = Math.min(width, 420);
  const colW = Math.floor((w - 14 * 2 - GAP * 2) / 3);
  const mascot = Math.round(Math.min(88, w * 0.23));
  // 海豹在牆後面：露出頭和眼睛（約上面六成），身體被牆蓋住
  const wallTop = Math.round(mascot * 0.62);
  return (
    <View style={{ width: w, height }}>
      <View style={{ position: "absolute", left: 22, top: 0 }}>
        <Mascot mood="wave" size={mascot} />
      </View>
      <View style={[styles.wall, { top: wallTop }, shadow("float", palette.sea700)]}>
        <View style={[styles.wallInner, { gap: GAP, paddingHorizontal: 14 }]}>
          <WallColumn cards={WALL[0]} width={colW} duration={30000} offset={0} active={active} />
          <View style={{ marginTop: -colW * 0.45 }}>
            <WallColumn cards={WALL[1]} width={colW} duration={36000} reverse offset={0.3} active={active} />
          </View>
          <WallColumn cards={WALL[2]} width={colW} duration={33000} offset={0.55} active={active} />
        </View>
        <LinearGradient pointerEvents="none" colors={["#ffffff", "rgba(255,255,255,0)"]} style={[styles.wallFade, { top: 0, height: 26 }]} />
        <LinearGradient pointerEvents="none" colors={["rgba(255,255,255,0)", "#ffffff"]} style={[styles.wallFade, { bottom: 0, height: 44 }]} />
      </View>
    </View>
  );
});

/** 2：相機方框裡的計時（海豹划船＋經過時間＋出發照拍立得）＋黃色快門「出發」 */
export const TimerArt = memo(function TimerArt({ width }: { width: number; height?: number; active?: boolean }) {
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
              <Image source={ONBOARDING_PHOTOS.coffee} alt="" style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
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
export const RoomsArt = memo(function RoomsArt({ width }: { width: number; height?: number; active?: boolean }) {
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
      {/* 海豹站在左下（左邊那張卡比較高、右邊那張往下錯開）：不疊在任何一張卡上 */}
      <View style={{ position: "absolute", left: w * 0.08, bottom: -4 }}>
        <Mascot mood="wave" size={w * 0.27} />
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
export const CheerArt = memo(function CheerArt({ width }: { width: number; height?: number; active?: boolean }) {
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
            <Image source={ONBOARDING_PHOTOS.track} alt="" style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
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
      <View style={{ position: "absolute", right: w * 0.01, bottom: -6 }}>
        <Mascot mood="clap" size={w * 0.27} />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wall: { position: "absolute", left: 0, right: 0, bottom: 0, borderRadius: 30, backgroundColor: palette.white, overflow: "hidden" },
  wallInner: { flexDirection: "row", paddingTop: 10 },
  wallFade: { position: "absolute", left: 0, right: 0 },
  tile: { borderRadius: 16, overflow: "hidden", backgroundColor: palette.sand200 },
  tileShade: { position: "absolute", left: 0, right: 0, bottom: 0, height: "45%" },
  tileWho: { position: "absolute", left: 6, top: 6, maxWidth: "88%", flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(255,255,255,0.92)", borderRadius: radii.pill, paddingVertical: 2, paddingLeft: 2, paddingRight: 7 },
  tileReact: { position: "absolute", right: 6, top: 6, backgroundColor: "rgba(255,255,255,0.94)", borderRadius: radii.pill, paddingHorizontal: 7, paddingVertical: 3 },
  tileChip: { position: "absolute", left: 6, right: 6, bottom: 6, borderRadius: radii.pill, paddingHorizontal: 8, paddingVertical: 4, alignItems: "center" },
  tileChipText: { fontSize: 10.5, fontWeight: "800" },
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
