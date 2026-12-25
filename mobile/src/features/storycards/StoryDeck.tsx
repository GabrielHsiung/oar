/**
 * 一張一張翻的故事卡（像 IG 限時動態／Spotify Wrapped）：每週／每月回顧、旅程回顧共用。
 *
 * - 畫面中間是 9:16 的「畫布」：畫面上看到的就是分享出去的那張（react-native-view-shot 擷取成 1080×1920 PNG → 系統分享，
 *   IG 限時動態、LINE、存相簿都可以）。卡片用 u（＝畫布寬 / 360）當單位排版，任何螢幕比例都一樣。
 * - 點右邊 2/3 下一張、左邊 1/3 上一張；上面一排進度條；每張 7 秒自動往下（示範建置不自動翻，E2E 才截得到每張）。
 * - 每張卡換頁時重新掛載：卡片裡的 entering 動畫（淡入、往上浮、數字滾動）每次都會跑。
 */
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Platform, Pressable, Share, StyleSheet, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Sharing from "expo-sharing";
import { StatusBar } from "expo-status-bar";
import { captureRef } from "react-native-view-shot";
import { shareImageWeb, sharePreparedWeb } from "@/lib/webShare";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Share2, X } from "lucide-react-native";
import { DEMO } from "@/data/demo-flag";
import { haptics } from "@/lib/haptics";
import { palette, radii } from "@/theme";
import { Button } from "@/ui/Button";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { useT } from "@/i18n";

export interface StoryCard {
  key: string;
  /** 背景漸層（上→下） */
  colors: [string, string, ...string[]];
  render: (ctx: { u: number }) => ReactNode;
}

const AUTO_MS = 7000;

export function StoryDeck({
  cards,
  onClose,
  shareTitle,
  testID = "story",
  finishLabel,
  onFinish,
}: {
  cards: StoryCard[];
  onClose: () => void;
  /** 系統分享視窗的標題 */
  shareTitle: string;
  testID?: string;
  /** 最後一張的主要按鈕（預設「完成」＝關閉） */
  finishLabel?: string;
  onFinish?: () => void;
}) {
  const { tr } = useT();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const [sharing, setSharing] = useState(false);
  const canvas = useRef<ComponentRef<typeof View>>(null);
  const progress = useSharedValue(0);
  const count = cards.length;
  const last = index >= count - 1;

  const W = Math.floor(Math.min(width - 24, ((height - insets.top - insets.bottom - 132) * 9) / 16));
  const H = Math.round((W * 16) / 9);
  const u = W / 360;

  const go = useCallback(
    (d: number) => {
      setIndex((i) => {
        const n = Math.max(0, Math.min(count - 1, i + d));
        if (n !== i) haptics.select();
        return n;
      });
    },
    [count],
  );

  // 自動往下翻（分享中、最後一張、示範建置不翻）
  useEffect(() => {
    cancelAnimation(progress);
    progress.value = 0;
    if (DEMO || sharing || last) {
      progress.value = last ? 1 : 0;
      return;
    }
    progress.value = withTiming(1, { duration: AUTO_MS, easing: Easing.linear }, (done) => {
      if (done) scheduleOnRN(go, 1);
    });
  }, [index, sharing, last, go, progress]);

  const share = async () => {
    if (sharing || !canvas.current) return;
    setSharing(true);
    haptics.light();
    try {
      if (Platform.OS === "web") {
        // 網頁版：上一次因為「離點擊太久」被 Safari 擋下 → 這次點擊直接分享做好的圖（lib/webShare.ts）
        const again = await sharePreparedWeb(`deck:${shareTitle}:${index}`, shareTitle);
        if (again) return;
      }
      const uri = await captureRef(canvas as unknown as Parameters<typeof captureRef>[0], { format: "png", quality: 1, width: 1080, height: 1920, result: "tmpfile" });
      if (Platform.OS === "web") {
        const r = await shareImageWeb(uri, { title: shareTitle, key: `deck:${shareTitle}:${index}` });
        if (r === "blocked") toast(tr("web.shareTapAgain"));
        else if (r === "downloaded") toast(tr("web.imageDownloaded"));
      } else if (await Sharing.isAvailableAsync().catch(() => false)) {
        await Sharing.shareAsync(uri, { mimeType: "image/png", UTI: "public.png", dialogTitle: shareTitle });
      } else if (Platform.OS === "ios") {
        await Share.share({ url: uri, message: shareTitle });
      } else {
        toast(tr("storycards.cantShare"));
      }
    } catch {
      haptics.warning();
      toast(tr("storycards.couldntMake"));
    } finally {
      setSharing(false);
    }
  };

  const card = cards[Math.min(index, count - 1)];

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]} testID={testID}>
      <StatusBar style="light" />
      <View style={[styles.bars, { width: W }]}>
        {cards.map((c, i) => (
          <Bar key={c.key} state={i < index ? "done" : i === index ? "active" : "todo"} progress={progress} />
        ))}
      </View>
      <View style={[styles.topRow, { width: W }]}>
        <Text variant="micro" style={styles.counter} tabular>
          {index + 1} / {count}
        </Text>
        <PressableScale onPress={onClose} hitSlop={12} accessibilityLabel={tr("common.close")} testID={`${testID}-close`} style={styles.close}>
          <X size={22} color={palette.white} strokeWidth={2.6} />
        </PressableScale>
      </View>

      <View style={{ width: W, height: H, borderRadius: 22 * u, overflow: "hidden" }}>
        <View ref={canvas} collapsable={false} style={{ width: W, height: H }} testID={`${testID}-card-${index}`}>
          <LinearGradient colors={card.colors} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }} />
          <View key={card.key} style={StyleSheet.absoluteFill}>
            {card.render({ u })}
          </View>
        </View>
        {/* 點左邊上一張、右邊下一張（卡片本身沒有按鈕） */}
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <View style={styles.taps}>
            <Pressable style={{ flex: 1 }} onPress={() => go(-1)} accessibilityRole="button" accessibilityLabel={tr("storycards.previous")} testID={`${testID}-prev`} />
            <Pressable style={{ flex: 2 }} onPress={() => go(1)} accessibilityRole="button" accessibilityLabel={tr("storycards.next")} testID={`${testID}-next`} />
          </View>
        </View>
      </View>

      <View style={[styles.actions, { width: W }]}>
        <PressableScale onPress={() => void share()} disabled={sharing} testID={`${testID}-share`} accessibilityLabel={tr("storycards.shareThisCard")} style={styles.shareBtn}>
          <Share2 size={18} color={palette.ink900} strokeWidth={2.4} />
          <Text variant="callout" style={{ color: palette.ink900, fontWeight: "800" }}>
            {sharing ? tr("storycards.making") : tr("storycards.shareToStory")}
          </Text>
        </PressableScale>
        {last ? (
          <View style={{ flex: 1 }}>
            <Button title={finishLabel ?? tr("storycards.done")} variant="sun" onPress={onFinish ?? onClose} testID={`${testID}-finish`} />
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <Button title={tr("storycards.next")} variant="secondary" onPress={() => go(1)} testID={`${testID}-next-btn`} />
          </View>
        )}
      </View>
    </View>
  );
}

function Bar({ state, progress }: { state: "done" | "active" | "todo"; progress: { value: number } }) {
  const fill = useAnimatedStyle(() => ({ width: `${(state === "done" ? 1 : state === "active" ? progress.value : 0) * 100}%` }));
  return (
    <View style={styles.bar}>
      <Animated.View style={[styles.barFill, fill]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.sea900, alignItems: "center" },
  bars: { flexDirection: "row", gap: 4, height: 3 },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.28)", overflow: "hidden" },
  barFill: { height: 3, backgroundColor: palette.white },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", height: 40 },
  counter: { color: "rgba(255,255,255,0.75)", fontWeight: "700" },
  close: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  taps: { flex: 1, flexDirection: "row" },
  actions: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 14 },
  shareBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 52,
    paddingHorizontal: 18,
    borderRadius: radii.pill,
    backgroundColor: palette.white,
  },
});
