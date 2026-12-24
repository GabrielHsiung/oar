/**
 * 第一次打開 App 的介紹（onboarding）：4 頁左右滑（或按「下一步」），最後「開始使用」→ 登入。
 * - 右上「略過」（最後一頁不顯示）；下方圓點跟著手指的位置變長／變色（UI 執行緒）
 * - 插畫跟著捲動有一點視差＋淡入（Emil：只動 transform／opacity；減少動態時不位移）
 * - 也可以從 設定 › 關於拍拍 ›「看看拍拍怎麼玩」再看一次（mode="replay"：最後一頁的按鈕是「知道了」）
 */
import { memo, useCallback, useRef, useState } from "react";
import { StyleSheet, View, useWindowDimensions, type ScrollViewInstance } from "react-native";
import Animated, { Extrapolation, interpolate, interpolateColor, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { ArrowRight } from "lucide-react-native";
import { haptics } from "@/lib/haptics";
import { palette, radii, space } from "@/theme";
import { Button } from "@/ui/Button";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { CheerArt, HeroArt, RoomsArt, TimerArt } from "./Illustrations";
import { useT } from "@/i18n";

type PageKey = "p1" | "p2" | "p3" | "p4";
const PAGES: { key: PageKey; Art: typeof HeroArt; sky: [string, string] }[] = [
  { key: "p1", Art: HeroArt, sky: [palette.sea50, palette.sun100] },
  { key: "p2", Art: TimerArt, sky: [palette.sun100, palette.sea50] },
  { key: "p3", Art: RoomsArt, sky: [palette.leaf50, palette.sea50] },
  { key: "p4", Art: CheerArt, sky: [palette.coral100, palette.sun100] },
];

export const Onboarding = memo(function Onboarding({ onDone, mode = "first" }: { onDone: () => void; mode?: "first" | "replay" }) {
  const { tr } = useT();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const x = useSharedValue(0);
  const ref = useRef<ScrollViewInstance>(null);
  const [page, setPage] = useState(0);
  const last = page === PAGES.length - 1;

  const onScroll = useAnimatedScrollHandler((e) => {
    x.value = e.contentOffset.x;
  });

  // 目前第幾頁：跟著捲動位置算（手指滑、按「下一步」都一樣）
  const onPage = useCallback((p: number) => {
    setPage(p);
    haptics.select();
  }, []);
  useAnimatedReaction(
    () => Math.round(x.value / Math.max(1, width)),
    (p, prev) => {
      if (prev !== null && p !== prev) scheduleOnRN(onPage, p);
    },
    [width],
  );

  const next = useCallback(() => {
    if (last) {
      haptics.success();
      onDone();
      return;
    }
    haptics.light();
    ref.current?.scrollTo({ x: (page + 1) * width, animated: true });
  }, [last, page, width, onDone]);

  const artH = Math.min(height * 0.46, width * 1.02);

  return (
    <View style={styles.root} testID="onboarding">
      <StatusBar style="dark" />
      <Background x={x} width={width} />

      <Animated.ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        testID="onboarding-pager"
      >
        {PAGES.map(({ key, Art }, i) => (
          <Page key={key} index={i} x={x} width={width} topPad={insets.top + 64} artH={artH} title={tr(`onboarding.${key}Title`)} body={tr(`onboarding.${key}Body`)}>
            <Art width={width - space.page * 2} height={artH} active={page === i} />
          </Page>
        ))}
      </Animated.ScrollView>

      {/* 右上：略過 */}
      {!last && (
        <PressableScale onPress={() => (haptics.select(), onDone())} haptic={false} hitSlop={10} accessibilityLabel={tr("onboarding.skip")} style={[styles.skip, { top: insets.top + 10 }]} testID="onboarding-skip">
          <Text variant="callout" style={{ color: palette.ink700, fontWeight: "700" }}>
            {tr("onboarding.skip")}
          </Text>
        </PressableScale>
      )}

      {/* 下方：圓點＋下一步／開始使用 */}
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 18 }]}>
        <View style={styles.dots} accessibilityRole="adjustable" accessibilityLabel={tr("onboarding.page", { n: page + 1, total: PAGES.length })}>
          {PAGES.map((p, i) => (
            <Dot key={p.key} index={i} x={x} width={width} />
          ))}
        </View>
        {last ? (
          <Button
            title={mode === "replay" ? tr("onboarding.gotIt") : tr("onboarding.start")}
            onPress={next}
            icon={<ArrowRight size={20} color="#fff" strokeWidth={2.6} />}
            testID="onboarding-start"
            style={styles.cta}
          />
        ) : (
          <Button title={tr("onboarding.next")} onPress={next} variant="secondary" testID="onboarding-next" style={styles.cta} />
        )}
      </View>
    </View>
  );
});

/** 背景天空：跟著頁面在兩組顏色之間漸變 */
function Background({ x, width }: { x: SharedValue<number>; width: number }) {
  const input = PAGES.map((_, i) => i * width);
  const top = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(x.value, input, PAGES.map((p) => p.sky[0])) }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, top]}>
      <LinearGradient colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.85)", palette.white]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

function Page({ index, x, width, topPad, artH, title, body, children }: { index: number; x: SharedValue<number>; width: number; topPad: number; artH: number; title: string; body: string; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const range = [(index - 1) * width, index * width, (index + 1) * width];
  const art = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, range, [0, 1, 0], Extrapolation.CLAMP),
    transform: reduce
      ? []
      : [{ translateX: interpolate(x.value, range, [width * 0.35, 0, -width * 0.35], Extrapolation.CLAMP) }, { scale: interpolate(x.value, range, [0.92, 1, 0.92], Extrapolation.CLAMP) }],
  }));
  const copy = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, range, [0, 1, 0], Extrapolation.CLAMP),
    transform: reduce ? [] : [{ translateY: interpolate(x.value, range, [16, 0, 16], Extrapolation.CLAMP) }],
  }));
  return (
    <View style={{ width, paddingTop: topPad, paddingHorizontal: space.page }} testID={`onboarding-page-${index}`}>
      <Animated.View style={[{ height: artH, alignItems: "center", justifyContent: "center" }, art]}>{children}</Animated.View>
      <Animated.View style={[styles.copy, copy]}>
        <Text variant="title" align="center" style={{ fontSize: 28, lineHeight: 36, fontWeight: "900" }} accessibilityRole="header">
          {title}
        </Text>
        <Text variant="body" color="textMuted" align="center" style={{ marginTop: 10, lineHeight: 24 }}>
          {body}
        </Text>
      </Animated.View>
    </View>
  );
}

function Dot({ index, x, width }: { index: number; x: SharedValue<number>; width: number }) {
  const range = [(index - 1) * width, index * width, (index + 1) * width];
  const style = useAnimatedStyle(() => ({
    width: interpolate(x.value, range, [8, 26, 8], Extrapolation.CLAMP),
    backgroundColor: interpolateColor(x.value, range, [palette.ink300, palette.sea500, palette.ink300]),
  }));
  return <Animated.View style={[styles.dot, style]} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.white },
  skip: { position: "absolute", right: 14, height: 44, paddingHorizontal: 14, borderRadius: radii.pill, justifyContent: "center", backgroundColor: "rgba(255,255,255,0.7)" },
  copy: { marginTop: 22, paddingHorizontal: 8 },
  bottom: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: space.page, gap: 18 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6, height: 8 },
  dot: { height: 8, borderRadius: 4 },
  cta: { alignSelf: "stretch" },
});
