import { memo, useEffect, useRef } from "react";
import { Pressable, StyleSheet, Text as RNText, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { MessageCircle, Plus } from "lucide-react-native";
import { palette, radii, useTheme } from "@/theme";
import { dur, spring } from "@/theme/motion";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { QUICK_EMOJIS } from "./emoji";
import { useT } from "@/i18n";

export interface ReactionSummary {
  emoji: string;
  count: number;
  mine: boolean;
  userIds: string[];
}

/**
 * 照片下方的回應列（RN-UX §5.5）：
 * 上：已有回應＝疊在一起的表情＋「小明、小華 和其他 3 人」（點了看是誰 → onWho）
 * 下：❤️🔥👏🙏😂＋「＋」＋「回覆 n」
 * 點表情：往上彈 24pt 再落回（spring.bouncy）＋ Light 觸感；再點一次＝取消（core react 的規則）。
 * 純顯示元件：資料由外面算好傳進來（卡片 memo 才有效）。
 */
export const ReactionBar = memo(function ReactionBar({
  reactions,
  names,
  replies,
  onReact,
  onMore,
  onReply,
  onWho,
  tone = "default",
}: {
  reactions: ReactionSummary[];
  /** 「小明、小華 和其他 3 人」 */
  names: string;
  replies: number;
  onReact: (emoji: string) => void;
  onMore: () => void;
  onReply: () => void;
  onWho?: () => void;
  tone?: "default" | "dark";
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const dark = tone === "dark";
  const myEmoji = reactions.find((r) => r.mine)?.emoji ?? null;
  const customMine = myEmoji && !(QUICK_EMOJIS as readonly string[]).includes(myEmoji) ? myEmoji : null;
  const total = reactions.reduce((n, r) => n + r.count, 0);

  return (
    <View style={styles.wrap}>
      {total > 0 && (
        <Pressable onPress={onWho} hitSlop={6} style={styles.summary} accessibilityRole="button" accessibilityLabel={tr("social.reactions", { total, names })}>
          <View style={styles.stack}>
            {reactions.slice(0, 3).map((r, i) => (
              <View key={r.emoji} style={[styles.stackItem, { backgroundColor: dark ? "rgba(255,255,255,0.14)" : c.surface, marginLeft: i ? -8 : 0, zIndex: 3 - i }]}>
                <RNText style={styles.stackEmoji} allowFontScaling={false}>
                  {r.emoji}
                </RNText>
              </View>
            ))}
          </View>
          <Text variant="caption" color={dark ? undefined : "textMuted"} numberOfLines={1} style={[{ flex: 1 }, dark && { color: "rgba(255,255,255,0.8)" }]}>
            {names}
          </Text>
        </Pressable>
      )}

      <View style={styles.row}>
        <View style={[styles.quick, { backgroundColor: dark ? "rgba(255,255,255,0.12)" : c.surface, borderColor: dark ? "transparent" : c.line }]} accessibilityRole="toolbar" accessibilityLabel={tr("social.reactToThisPhoto")}>
          {QUICK_EMOJIS.map((e) => (
            <EmojiButton key={e} emoji={e} on={myEmoji === e} onPress={onReact} />
          ))}
          <PressableScale
            haptic="light"
            scaleTo={0.85}
            onPress={onMore}
            accessibilityLabel={customMine ? tr("social.myReactionPickAnotherEmoji", { customMine }) : tr("social.moreEmoji")}
            style={[styles.emojiBtn, customMine && { backgroundColor: palette.coral100 }]}
          >
            {customMine ? (
              <RNText style={styles.emoji} allowFontScaling={false}>
                {customMine}
              </RNText>
            ) : (
              <Plus size={20} strokeWidth={2.4} color={dark ? palette.white : c.textMuted} />
            )}
          </PressableScale>
        </View>

        <PressableScale haptic="light" scaleTo={0.9} onPress={onReply} hitSlop={6} style={styles.reply} accessibilityLabel={replies ? tr("social.replies", { replies }) : tr("social.reply")}>
          <MessageCircle size={20} strokeWidth={2.2} color={dark ? palette.white : c.text} />
          <Text variant="callout" style={[{ fontWeight: "700" }, dark && { color: palette.white }]}>
            {tr("social.reply")}
          </Text>
          {replies > 0 && (
            <Text variant="callout" color={dark ? undefined : "textMuted"} tabular style={dark && { color: "rgba(255,255,255,0.75)" }}>
              {replies}
            </Text>
          )}
        </PressableScale>
      </View>
    </View>
  );
});

/** 一顆表情：選到時從按鈕往上彈 24pt 再落回 */
const EmojiButton = memo(function EmojiButton({ emoji, on, onPress }: { emoji: string; on: boolean; onPress: (e: string) => void }) {
  const { tr } = useT();
  const reduce = useReducedMotion();
  const y = useSharedValue(0);
  const s = useSharedValue(1);
  const prev = useRef(on);
  useEffect(() => {
    if (on && !prev.current && !reduce) {
      y.value = withSequence(withTiming(-24, { duration: dur.fast }), withSpring(0, spring.bouncy));
      s.value = withSequence(withTiming(1.35, { duration: dur.fast }), withSpring(1, spring.bouncy));
    }
    prev.current = on;
  }, [on, reduce, s, y]);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { scale: s.value }] }));
  return (
    <PressableScale
      haptic="light"
      scaleTo={0.8}
      onPress={() => onPress(emoji)}
      accessibilityLabel={on ? tr("social.remove", { emoji }) : tr("social.reactWith", { emoji })}
      accessibilityState={{ selected: on }}
      style={[styles.emojiBtn, on && { backgroundColor: palette.coral100 }]}
    >
      <Animated.View style={anim}>
        <RNText style={styles.emoji} allowFontScaling={false}>
          {emoji}
        </RNText>
      </Animated.View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  summary: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 28 },
  stack: { flexDirection: "row" },
  stackItem: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: "rgba(255,255,255,0.9)" },
  stackEmoji: { fontSize: 14 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  quick: { flexDirection: "row", alignItems: "center", borderRadius: radii.pill, padding: 3, borderWidth: StyleSheet.hairlineWidth },
  emojiBtn: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  emoji: { fontSize: 22, lineHeight: 28 },
  reply: { flexDirection: "row", alignItems: "center", gap: 6, height: 44, paddingHorizontal: 8 },
});
