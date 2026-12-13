import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown, Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Check, Minus, Sparkles, X } from "lucide-react-native";
import { framesFor } from "@paipai/core/frames";
import { PLANS, plusPerks } from "@paipai/core/plans";
import { PURCHASES_READY, PLUS_PRICES, purchasePlus, restorePurchases, type PlusPeriod } from "@/features/plus/purchase";
import { SHOWCASE_THEMES, ThemeArt, type ThemeId } from "@/features/plus/themes";
import { usePlan } from "@/features/settings/hooks";
import { PhotoFrame } from "@/features/social/PhotoFrame";
import { haptics } from "@/lib/haptics";
import { palette, radii, shadow, space, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { localized, tr, useT } from "@/i18n";

const free = PLANS.free.limits;
const plus = PLANS.plus.limits;
/** 免費版 vs Plus：數字都從 PLANS 來 */
const COMPARE: { label: string; free: string | boolean; plus: string | boolean }[] = localized(() => [
  { label: tr("plus.journeysAtOnce"), free: tr("plus.roomsCount", { maxActiveRooms: free.maxActiveRooms }), plus: tr("plus.roomsCount", { maxActiveRooms: plus.maxActiveRooms }) },
  { label: tr("plus.roomSize"), free: tr("plus.people", { maxMembers: free.maxMembers }), plus: tr("plus.people", { maxMembers: plus.maxMembers }) },
  { label: tr("plus.specialRoomThemes"), free: free.premiumThemes, plus: plus.premiumThemes },
  { label: tr("common.myPhotoFrame"), free: free.photoFrames, plus: plus.photoFrames },
  { label: tr("plus.specialReactionsAvatarRings"), free: free.premiumReactions, plus: plus.premiumReactions },
  { label: tr("plus.advancedSettings"), free: free.advancedSettings, plus: plus.advancedSettings },
]);
const FRAME_BG: ThemeId[] = ["sunset", "ocean", "sakura", "aurora", "starry", "sunset"];
const HERO_H = 300;

/**
 * 拍拍 Plus（modal，RN-UX §6.9）：星空主視覺＋海豹、權益（PLUS_PERKS 順序）、特別主題與相框展示、
 * 免費版／Plus 比較、方案膠囊（月／年）。購買走 purchasePlus()：商店內購還沒接，按鈕顯示「即將推出」。
 * 原則：免費版完整好用，Plus 是「更多、更漂亮」。
 */
export default function PlusScreen() {
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const reduce = useReducedMotion();
  const { isPlus, until } = usePlan();
  const [period, setPeriod] = useState<PlusPeriod>("yearly");
  const [busy, setBusy] = useState(false);

  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });
  const heroArt = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(y.value, [-200, 0, HERO_H], [-100, 0, HERO_H * 0.4], Extrapolation.CLAMP) },
      { scale: interpolate(y.value, [-200, 0], [1.5, 1], Extrapolation.CLAMP) },
    ],
  }));

  // 捲過主視覺後，狀態列後面補一條深色底（內容不會從時間／電量圖示底下透出來）
  const statusScrim = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [HERO_H - 60, HERO_H - 10], [0, 1], Extrapolation.CLAMP) }));

  const buy = async () => {
    setBusy(true);
    const r = await purchasePlus(period);
    setBusy(false);
    if (r.ok) {
      haptics.success();
      toast(tr("plus.welcomeToPlus"));
      return;
    }
    if (r.reason !== "cancelled") {
      haptics.light();
      toast(r.message);
    }
  };

  const restore = async () => {
    const r = await restorePurchases();
    toast(r.ok ? tr("plus.purchasesRestored") : r.message);
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace("/me"));

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <StatusBar style="light" />
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: (isPlus ? 40 : 190) + insets.bottom }}>
        {/* 主視覺 */}
        <View style={[styles.hero, { height: HERO_H + insets.top }]}>
          <Animated.View style={[StyleSheet.absoluteFill, heroArt]}>
            <ThemeArt theme="starry" style={StyleSheet.absoluteFill} />
          </Animated.View>
          <LinearGradient colors={["transparent", "rgba(23,35,49,0.45)"]} style={StyleSheet.absoluteFill} pointerEvents="none" />
          <View style={[styles.heroInner, { paddingTop: insets.top + 36 }]}>
            <View>
              <Text style={styles.crown} accessibilityElementsHidden>
                👑
              </Text>
              <Mascot mood="clap" size={104} />
            </View>
            <View style={styles.titleRow}>
              <Text variant="title" style={{ color: "#fff" }}>
                {tr("common.paipaiPlus")}
              </Text>
              <Sparkles size={22} color={palette.sun400} strokeWidth={2.4} />
            </View>
            <Text variant="callout" style={{ color: "rgba(255,255,255,0.85)", marginTop: 4 }}>
              {tr("plus.moreJourneysBiggerRoomsPrettier")}
            </Text>
            <View style={[styles.status, { backgroundColor: isPlus ? palette.sun400 : "rgba(255,255,255,0.18)" }]}>
              {isPlus && <Sparkles size={14} color={palette.ink900} />}
              <Text variant="caption" style={{ color: isPlus ? palette.ink900 : "#fff", fontWeight: "800" }}>
                {isPlus ? (until ? tr("plus.plusUntil", { until }) : tr("plus.youreAPlusMember")) : tr("plus.youreOnFree")}
              </Text>
            </View>
          </View>
        </View>

        <View style={{ paddingHorizontal: space.page }}>
          {/* 權益 */}
          <SectionTitle>{tr("plus.whatYouGetWithPlus")}</SectionTitle>
          <Card padded={false} style={{ paddingVertical: 4 }}>
            {plusPerks().map((p, i) => (
              <Animated.View
                key={p.title}
                entering={reduce ? undefined : FadeInDown.duration(dur.base).delay(Math.min(i, 5) * 30)}
                style={[styles.perk, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: c.line }]}
              >
                <View style={[styles.perkIcon, { backgroundColor: c.surfaceMuted }]}>
                  <Text style={{ fontSize: 22 }}>{p.emoji}</Text>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong" style={{ fontSize: 15 }}>
                    {p.title}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {p.detail}
                  </Text>
                </View>
              </Animated.View>
            ))}
          </Card>
        </View>

        {/* 特別主題 */}
        <View style={{ paddingHorizontal: space.page }}>
          <SectionTitle>{tr("plus.specialRoomThemes")}</SectionTitle>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={128 + 12} contentContainerStyle={styles.hScroll}>
          {SHOWCASE_THEMES.map((t) => (
            <View key={t.id} style={{ width: 128 }}>
              <View style={[styles.themeCard, shadow("card", c.shadow)]}>
                <ThemeArt theme={t.id} style={StyleSheet.absoluteFill} />
              </View>
              <Text variant="caption" align="center" style={{ marginTop: 6, fontWeight: "700" }}>
                {t.name}
              </Text>
              <Text variant="micro" color="textMuted" align="center" numberOfLines={1} style={{ fontWeight: "500" }}>
                {t.line}
              </Text>
            </View>
          ))}
        </ScrollView>

        {/* 我的相框 */}
        <View style={{ paddingHorizontal: space.page }}>
          <SectionTitle>{tr("common.myPhotoFrame")}</SectionTitle>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={128 + 12} contentContainerStyle={styles.hScroll}>
          {framesFor().map((f, i) => (
            <View key={f.id} style={{ width: 128 }}>
              <View style={[styles.frameCard, shadow("card", c.shadow)]}>
                <ThemeArt theme={FRAME_BG[i % FRAME_BG.length]} style={StyleSheet.absoluteFill} />
                <PhotoFrame frame={f.id} date="12/24" />
              </View>
              <Text variant="caption" align="center" style={{ marginTop: 6, fontWeight: "700" }}>
                {f.name}
              </Text>
            </View>
          ))}
        </ScrollView>
        <Text variant="caption" color="textMuted" style={{ marginTop: 8, marginHorizontal: space.page + 4 }}>
          {tr("plus.pickAFrameAndFriends")}
        </Text>

        {/* 比較表 */}
        <View style={{ paddingHorizontal: space.page }}>
          <SectionTitle>{tr("plus.freeVsPlus")}</SectionTitle>
          <Card padded={false} style={{ overflow: "hidden" }}>
            <View style={styles.cmpRow}>
              <View style={{ flex: 1 }} />
              <View style={styles.cmpCol}>
                <Text variant="caption" color="textMuted" style={{ fontWeight: "800" }}>
                  {tr("plus.free")}
                </Text>
              </View>
              <View style={[styles.cmpCol, styles.cmpPlus, { borderTopLeftRadius: 14, borderTopRightRadius: 14 }]}>
                <Sparkles size={12} color={palette.sun400} />
                <Text variant="caption" style={{ color: palette.sun400, fontWeight: "800" }}>
                  Plus
                </Text>
              </View>
            </View>
            {COMPARE.map((row, i) => (
              <View key={row.label} style={[styles.cmpRow, { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: c.line }]}>
                <Text variant="callout" style={{ flex: 1, paddingLeft: 16, paddingVertical: 14, fontWeight: "600" }}>
                  {row.label}
                </Text>
                <View style={styles.cmpCol}>
                  <Cell v={row.free} />
                </View>
                <View style={[styles.cmpCol, styles.cmpPlus, i === COMPARE.length - 1 && { borderBottomLeftRadius: 14, borderBottomRightRadius: 14 }]}>
                  <Cell v={row.plus} strong />
                </View>
              </View>
            ))}
          </Card>
          <Text variant="caption" color="textMuted" style={{ marginTop: 10, marginHorizontal: 4, lineHeight: 19 }}>
            {tr("plus.freeGivesYouAllOf")}
          </Text>
          {isPlus && (
            <View style={styles.thanks}>
              <Sparkles size={16} color={palette.sun700} />
              <Text variant="callout" style={{ fontWeight: "700" }}>
                {tr("plus.thanksForSupportingPaipai")}
              </Text>
            </View>
          )}
        </View>
      </Animated.ScrollView>

      <Animated.View pointerEvents="none" style={[styles.statusScrim, { height: insets.top }, statusScrim]} />

      {/* 關閉 */}
      <PressableScale onPress={close} haptic="select" hitSlop={8} accessibilityLabel={tr("common.off")} style={[styles.close, { top: insets.top + 10 }]}>
        <X size={20} color="#fff" strokeWidth={2.6} />
      </PressableScale>

      {/* 購買列 */}
      {!isPlus && (
        <View style={[styles.buyBar, { backgroundColor: c.surface, paddingBottom: insets.bottom + 10 }, shadow("float", c.shadow)]}>
          <View style={[styles.periods, { backgroundColor: c.surfaceMuted }]} accessibilityRole="radiogroup" accessibilityLabel={tr("plus.plan")}>
            {(Object.keys(PLUS_PRICES) as PlusPeriod[]).map((p) => {
              const on = p === period;
              const info = PLUS_PRICES[p];
              return (
                <PressableScale
                  key={p}
                  haptic="select"
                  onPress={() => setPeriod(p)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${info.label}${info.note ? tr("plus.commaNote", { note: info.note }) : ""}`}
                  style={[styles.period, on && [{ backgroundColor: c.surface }, shadow("press", c.shadow)]]}
                >
                  <Text variant="callout" style={{ fontWeight: on ? "800" : "600", color: on ? c.text : c.textMuted }}>
                    {info.label}
                    {info.price ? ` ${info.price}` : ""}
                  </Text>
                  {info.note ? (
                    <View style={styles.save}>
                      <Text variant="micro" style={{ color: palette.ink900 }}>
                        {info.note}
                      </Text>
                    </View>
                  ) : null}
                </PressableScale>
              );
            })}
          </View>
          <Button
            title={PURCHASES_READY ? tr("plus.upgradeToPlus") : tr("plus.comingSoon")}
            variant={PURCHASES_READY ? "sun" : "secondary"}
            busy={busy}
            icon={<Sparkles size={18} color={PURCHASES_READY ? palette.ink900 : palette.sun700} />}
            onPress={() => void buy()}
            style={{ marginTop: 10 }}
          />
          <View style={styles.links}>
            <PressableScale haptic="select" onPress={() => void restore()} hitSlop={6}>
              <Text variant="caption" color="textMuted" style={{ fontWeight: "700" }}>
                {tr("plus.restorePurchases")}
              </Text>
            </PressableScale>
            <Text variant="caption" color="textFaint">
              ·
            </Text>
            <PressableScale haptic="select" onPress={close} hitSlop={6}>
              <Text variant="caption" color="textMuted" style={{ fontWeight: "700" }}>
                {tr("common.notNow")}
              </Text>
            </PressableScale>
          </View>
        </View>
      )}
    </View>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <Text variant="section" color="textMuted" style={{ marginTop: 28, marginBottom: 10, marginLeft: 4 }}>
      {children}
    </Text>
  );
}

function Cell({ v, strong }: { v: string | boolean; strong?: boolean }) {
  const { tr } = useT();
  const { c } = useTheme();
  if (v === true) return <Check size={18} color={strong ? palette.sun400 : c.success} strokeWidth={3} accessibilityLabel={tr("plus.yes")} />;
  if (v === false) return <Minus size={16} color={c.textFaint} accessibilityLabel={tr("plus.no")} />;
  return (
    <Text variant="callout" tabular style={{ fontWeight: "800", color: strong ? "#fff" : c.text }}>
      {v}
    </Text>
  );
}

const styles = StyleSheet.create({
  statusScrim: { position: "absolute", left: 0, right: 0, top: 0, backgroundColor: palette.ink900 },
  root: { flex: 1 },
  hero: { overflow: "hidden", borderBottomLeftRadius: 36, borderBottomRightRadius: 36 },
  heroInner: { flex: 1, alignItems: "center", justifyContent: "flex-end", paddingBottom: 26, paddingHorizontal: 24 },
  crown: { position: "absolute", top: -22, alignSelf: "center", fontSize: 34, zIndex: 1, transform: [{ rotate: "-8deg" }] },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  status: { flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 16, borderRadius: radii.pill, marginTop: 14 },
  close: { position: "absolute", right: 16, width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.2)" },
  perk: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 12 },
  perkIcon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  hScroll: { paddingHorizontal: space.page, gap: 12 },
  themeCard: { width: 128, height: 160, borderRadius: radii.lg, overflow: "hidden" },
  frameCard: { width: 128, height: 128, borderRadius: radii.lg, overflow: "hidden" },
  cmpRow: { flexDirection: "row", alignItems: "stretch" },
  cmpCol: { width: 82, alignItems: "center", justifyContent: "center", paddingVertical: 12, flexDirection: "row", gap: 4 },
  cmpPlus: { backgroundColor: palette.ink900 },
  thanks: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 24 },
  buyBar: { position: "absolute", left: 0, right: 0, bottom: 0, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: space.page, paddingTop: 14 },
  periods: { flexDirection: "row", borderRadius: radii.pill, padding: 4 },
  period: { flex: 1, height: 40, borderRadius: radii.pill, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  save: { backgroundColor: palette.sun400, borderRadius: 8, paddingHorizontal: 6, height: 18, justifyContent: "center" },
  links: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 10, marginTop: 10, height: 28 },
});
