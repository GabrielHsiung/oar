import { memo, useCallback } from "react";
import { StyleSheet, Text as RNText, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import type { PrototypeState } from "@paipai/core/types";
import { haptics } from "@/lib/haptics";
import { palette, radii, shadow, useTheme } from "@/theme";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { useSocialStore } from "./bridge";
import { pokeAvailability, pokeRoomFor, useCountdown, waitLabel, type PokeTarget } from "./poke";
import { useT } from "@/i18n";

/** 「叩叩」：Light ×2，間隔 90ms（RN-UX §3.2） */
export function knockHaptic() {
  haptics.light();
  setTimeout(haptics.light, 90);
}

/**
 * 「👋 敲一下」按鈕（限時動態底部、PokeSheet）：
 * 送出時手往右敲兩下（rotate 0→-12°→0 兩次，各 90ms）＋叩叩觸感＋Toast「敲了小晴一下 👋」。
 * 對方設了間隔 → 變灰「5 分鐘後可以再敲」（倒數）；不接受 → 「小晴目前不接受敲一下」不可按。
 */
export const PokeButton = memo(function PokeButton({
  target,
  name,
  body,
  variant = "solid",
  onSent,
  style,
}: {
  target: PokeTarget;
  name: string;
  /** 快速訊息（不給＝預設文字） */
  body?: string;
  /** solid＝大按鈕；glass＝限時動態深色底上的膠囊 */
  variant?: "solid" | "glass";
  onSent?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const toast = useToast();
  const reduce = useReducedMotion();
  const { state, actions } = useSocialStore();
  const avail = state ? pokeAvailability(state, target) : ({ kind: "noRoom" } as const);
  const left = useCountdown(avail.kind === "wait" ? avail.until : null);
  const waiting = avail.kind === "wait" && left > 0;
  const disabled = avail.kind === "refuse" || avail.kind === "blocked" || avail.kind === "noRoom" || waiting;

  const rot = useSharedValue(0);
  const hand = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot.value}deg` }] }));

  const send = useCallback(() => {
    if (!state) return;
    const roomId = pokeRoomFor(state, target);
    if (!roomId) return toast(tr("social.youDontShareAnyRooms"));
    const r = actions.nudge(roomId, target.userId, body);
    if (!r.ok) {
      haptics.warning();
      toast(r.error);
      return;
    }
    if (!reduce) {
      rot.value = withSequence(withTiming(-12, { duration: 90 }), withTiming(0, { duration: 90 }), withTiming(-12, { duration: 90 }), withTiming(0, { duration: 90 }));
    }
    knockHaptic();
    toast(body ? tr("social.cheeredOn", { name }) : tr("social.knockedOnSDoor", { name }));
    onSent?.();
  }, [state, target, actions, body, reduce, rot, toast, name, onSent, tr]);

  const label =
    avail.kind === "refuse" || avail.kind === "blocked"
      ? tr("social.isntAcceptingKnocksRightNow", { name })
      : avail.kind === "noRoom"
        ? tr("social.youDontShareAnyRooms")
        : waiting
          ? waitLabel(left)
          : tr("social.knock");

  const glass = variant === "glass";
  return (
    <PressableScale
      haptic={false}
      disabled={disabled}
      onPress={send}
      accessibilityLabel={disabled ? label : tr("social.knockOnSDoor", { name })}
      style={[
        glass ? styles.glass : styles.solid,
        !glass && { backgroundColor: disabled ? c.surfaceMuted : palette.sun400 },
        !glass && !disabled && shadow("card", palette.sun700),
        style,
      ]}
    >
      <View style={styles.row}>
        {!(avail.kind === "refuse" || avail.kind === "blocked") && (
          <Animated.View style={[hand, { transformOrigin: "bottom right" }]}>
            <RNText style={glass ? styles.handSm : styles.hand} allowFontScaling={false}>
              👋
            </RNText>
          </Animated.View>
        )}
        <Text
          variant={glass ? "callout" : "bodyStrong"}
          tabular={waiting}
          numberOfLines={1}
          style={[glass ? { color: palette.white, fontWeight: "700" } : { color: disabled ? c.textMuted : palette.ink900 }, { flexShrink: 1 }]}
        >
          {label}
        </Text>
      </View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  solid: { height: 56, borderRadius: radii.lg, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  glass: { height: 44, borderRadius: radii.pill, paddingHorizontal: 14, justifyContent: "center", backgroundColor: "rgba(255,255,255,0.16)" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  hand: { fontSize: 22 },
  handSm: { fontSize: 18 },
});
