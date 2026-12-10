/**
 * 收到「敲一下」（RN-UX §5.8）：App 在前景時，取代預設橫幅的俏皮版本。
 *
 * - 掛一次就好（app/_layout.tsx，PushProvider 裡）。用 useIncomingPoke 接推播／Realtime 的敲一下，回傳 true（不顯示預設橫幅）。
 * - 頂部卡片從上面彈下來；小海豹「叩叩」敲兩下（整隻往前傾 -14° 兩次，各 90ms）＋兩個「叩」字泡泡往上飄；
 *   同時「叩叩」觸感（Light ×2，間隔 90ms）。減少動態時只淡入、不敲。
 * - 「小明 敲了你一下 👋」＋快速訊息（「一起出發吧！」）＋小明頭像；點一下 → 相機（預選那個房間，p.route）。
 * - 5 秒自動收；往上滑或 ✕ 關閉。連續被敲：同一張卡換內容、再敲一次（不疊好幾張）。
 * - 只在登入時接；正在看那個人的限時動態時一樣顯示（敲一下本來就是要你注意）。
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  FadeIn,
  FadeOutUp,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import { getProfile } from "@paipai/core/selectors";
import { selectState, useData } from "@/data/store";
import { openPushRoute, useIncomingPoke, type IncomingPush } from "@/features/push";
import { useAuth } from "@/lib/auth";
import { palette, radii, shadow, useTheme } from "@/theme";
import { spring } from "@/theme/motion";
import { Avatar } from "@/ui/Avatar";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { knockHaptic } from "./PokeButton";
import { useT } from "@/i18n";

const SHOW_MS = 5000;

export function PokeKnock() {
  const { session } = useAuth();
  const router = useRouter();
  const [item, setItem] = useState<{ p: IncomingPush; n: number } | null>(null);
  const seq = useRef(0);

  useIncomingPoke((p) => {
    setItem({ p, n: ++seq.current });
    return true;
  }, !!session);

  const close = useCallback(() => setItem(null), []);
  const open = useCallback(
    (p: IncomingPush) => {
      setItem(null);
      if (p.route) openPushRoute(router, p.route);
    },
    [router],
  );

  useEffect(() => {
    if (!item) return;
    const t = setTimeout(close, SHOW_MS);
    return () => clearTimeout(t);
  }, [item, close]);

  if (!item) return null;
  return <KnockCard key="knock" item={item.p} knock={item.n} onOpen={open} onClose={close} />;
}

const KnockCard = memo(function KnockCard({
  item,
  knock,
  onOpen,
  onClose,
}: {
  item: IncomingPush;
  /** 每次被敲 +1：同一張卡再敲一次 */
  knock: number;
  onOpen: (p: IncomingPush) => void;
  onClose: () => void;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const sender = useData((s) => {
    const st = selectState(s);
    return st && item.senderId ? (getProfile(st, item.senderId) ?? null) : null;
  });
  const name = sender?.displayName ?? tr("common.friend");
  // i18n-exempt: the server writes the default knock body in Chinese
  const message = item.body && !/敲了你一下/.test(item.body) ? item.body : "";

  // 進場：從上面掉下來（spring.bouncy）；拖曳：往上跟手，超過 40pt 或甩上去就關
  const y = useSharedValue(reduce ? 0 : -140);
  const drag = useSharedValue(0);
  // 海豹敲門：r＝傾斜角度；k1／k2＝兩個「叩」泡泡
  const r = useSharedValue(0);
  const k1 = useSharedValue(0);
  const k2 = useSharedValue(0);

  useEffect(() => {
    if (!reduce) y.value = withSpring(0, spring.bouncy);
  }, [reduce, y]);

  useEffect(() => {
    // 落下後才敲（第一次等卡片到位 ~220ms；之後立刻）
    const delay = knock > 1 || reduce ? 0 : 220;
    const t = setTimeout(knockHaptic, delay);
    if (!reduce) {
      const tap = (d: number) =>
        withDelay(
          d,
          withSequence(
            withTiming(-14, { duration: 90, easing: Easing.out(Easing.quad) }),
            withTiming(0, { duration: 90, easing: Easing.in(Easing.quad) }),
            withTiming(-14, { duration: 90, easing: Easing.out(Easing.quad) }),
            withSpring(0, spring.bouncy),
          ),
        );
      r.value = tap(delay);
      k1.value = 0;
      k2.value = 0;
      k1.value = withDelay(delay + 60, withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }));
      k2.value = withDelay(delay + 240, withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }));
    }
    return () => clearTimeout(t);
  }, [knock, reduce, r, k1, k2]);

  const pan = useMemo(
    () =>
      Gesture.Pan()
    .activeOffsetY([-8, 8])
    .onUpdate((e) => {
      // 往下拉有阻力，往上跟手
      drag.value = e.translationY < 0 ? e.translationY : e.translationY * 0.25;
    })
    .onEnd((e) => {
      if (e.translationY < -40 || e.velocityY < -600) {
        drag.value = withTiming(-200, { duration: 160 });
        scheduleOnRN(onClose);
      } else drag.value = withSpring(0, { ...spring.dismiss, velocity: e.velocityY });
    }),
    [drag, onClose],
  );

  const cardStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value + drag.value }] }));
  const sealStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }, { translateX: r.value * 0.35 }] }));

  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 6, paddingHorizontal: 10 }]}>
      <GestureDetector gesture={pan}>
        <Animated.View
          entering={reduce ? FadeIn.duration(140) : undefined}
          exiting={FadeOutUp.duration(160)}
          style={[styles.card, { backgroundColor: c.surface }, shadow("float", c.shadow), cardStyle]}
          accessibilityLiveRegion="polite"
        >
          <PressableScale
            onPress={() => onOpen(item)}
            scaleTo={0.98}
            haptic={false}
            style={styles.row}
            accessibilityRole="button"
            accessibilityLabel={tr("social.knockedOnYourDoor", { name, v: message ? tr("social.commaMessage", { message }) : "" })}
            accessibilityHint={item.route ? tr("social.doubleTapToOpenThe") : undefined}
          >
            <View style={styles.sealBox}>
              <Animated.View style={[styles.seal, sealStyle]}>
                <Mascot mood="wave" size={50} />
              </Animated.View>
              <KnockBubble k={k1} dx={-6} left={2} />
              <KnockBubble k={k2} dx={10} left={18} />
            </View>
            <View style={styles.text}>
              <Text variant="callout" style={{ fontWeight: "800" }} numberOfLines={1}>
                {tr("social.knockedOnYourDoor2", { name })}</Text>
              <Text variant="caption" color="textMuted" numberOfLines={2}>
                {message || tr("social.tapToSnapAReply")}
              </Text>
            </View>
            {sender && <Avatar profile={sender} size={36} ring={c.surface} />}
          </PressableScale>
          <PressableScale onPress={onClose} haptic={false} scaleTo={0.9} style={styles.close} accessibilityRole="button" accessibilityLabel={tr("common.off")} hitSlop={10}>
            <X size={16} color={c.textFaint} strokeWidth={2.4} />
          </PressableScale>
        </Animated.View>
      </GestureDetector>
    </View>
  );
});

/** 「叩」字泡泡：從海豹頭上冒出、往上飄、淡掉 */
function KnockBubble({ k, dx, left }: { k: SharedValue<number>; dx: number; left: number }) {
  const { tr } = useT();
  const style = useAnimatedStyle(() => ({
    opacity: k.value === 0 ? 0 : k.value < 0.2 ? k.value * 5 : 1 - (k.value - 0.2) / 0.8,
    transform: [{ translateY: -22 * k.value }, { translateX: dx * k.value }, { scale: 0.6 + 0.5 * Math.min(1, k.value * 3) }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.knock, { left }, style]}>
      <Text variant="micro" style={styles.knockText}>
        {tr("social.knock2")}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radii.xl, flexDirection: "row", alignItems: "center", paddingLeft: 8, paddingRight: 4, minHeight: 72 },
  row: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  sealBox: { width: 56, height: 56, alignItems: "center", justifyContent: "center" },
  seal: { transformOrigin: "60% 90%" },
  knock: { position: "absolute", top: 0, backgroundColor: palette.sun100, borderRadius: radii.pill, paddingHorizontal: 5, paddingVertical: 1 },
  knockText: { color: palette.sun700, fontSize: 11 },
  text: { flex: 1, gap: 1 },
  close: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
});
