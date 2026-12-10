import { memo, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeOutUp, SlideInUp, useReducedMotion, FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AlarmClock, Camera, Hand, MessageCircle, Sparkles, X } from "lucide-react-native";
import { getProfile } from "@paipai/core/selectors";
import { selectState, useData } from "@/data/store";
import { radii, shadow, useTheme } from "@/theme";
import { Avatar } from "@/ui/Avatar";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import type { IncomingPush } from "./state";
import { useT } from "@/i18n";

/**
 * App 在前景時收到通知：頂部橫幅（取代系統通知）。點一下 → 跳到那則通知的地方；4.5 秒自動收；✕ 關閉。
 * 有寄件人時顯示頭像，否則依類型顯示圖示。
 */
export const InAppBanner = memo(function InAppBanner({
  item,
  onOpen,
  onClose,
}: {
  item: IncomingPush | null;
  onOpen: (p: IncomingPush) => void;
  onClose: () => void;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const sender = useData((s) => {
    const st = selectState(s);
    return st && item?.senderId ? (getProfile(st, item.senderId) ?? null) : null;
  });

  useEffect(() => {
    if (!item) return;
    const t = setTimeout(onClose, 4500);
    return () => clearTimeout(t);
  }, [item, onClose]);

  const Icon = item?.channel === "poke" ? Hand : item?.channel === "reminder" ? AlarmClock : item?.channel === "friend_posted" ? Camera : item?.kind === "chat" ? MessageCircle : Sparkles;

  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 6, paddingHorizontal: 10 }]}>
      {item && (
        <Animated.View
          key={item.id}
          entering={reduce ? FadeIn.duration(140) : SlideInUp.springify().damping(18).stiffness(220)}
          exiting={FadeOutUp.duration(160)}
          style={[styles.card, { backgroundColor: c.surface }, shadow("float", c.shadow)]}
          accessibilityLiveRegion="polite"
        >
          <PressableScale
            onPress={() => onOpen(item)}
            scaleTo={0.98}
            haptic={false}
            style={styles.row}
            accessibilityRole="button"
            accessibilityLabel={tr("push.titleBody", { title: item.title, body: item.body })}
            accessibilityHint={item.route ? tr("push.doubleTapToOpen") : undefined}
          >
            {sender ? (
              <Avatar profile={sender} size={40} />
            ) : (
              <View style={[styles.icon, { backgroundColor: c.primarySoft }]}>
                <Icon size={20} color={c.primary} strokeWidth={2.4} />
              </View>
            )}
            <View style={styles.text}>
              <Text variant="callout" style={{ fontWeight: "700" }} numberOfLines={1}>
                {item.title}
              </Text>
              {item.body ? (
                <Text variant="caption" color="textMuted" numberOfLines={2}>
                  {item.body}
                </Text>
              ) : null}
            </View>
          </PressableScale>
          <PressableScale onPress={onClose} haptic={false} scaleTo={0.9} style={styles.close} accessibilityRole="button" accessibilityLabel={tr("push.dismissNotification")} hitSlop={10}>
            <X size={16} color={c.textFaint} strokeWidth={2.4} />
          </PressableScale>
        </Animated.View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  card: { borderRadius: radii.xl, flexDirection: "row", alignItems: "center", paddingLeft: 12, paddingRight: 4, minHeight: 64 },
  row: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 11 },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  text: { flex: 1, gap: 1 },
  close: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
});
