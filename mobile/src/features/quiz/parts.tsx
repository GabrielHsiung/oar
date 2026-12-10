/**
 * 小測驗的共用零件：進度條、分數圓環、題目卡、選項列、回答串、小膠囊。
 * 動畫都在 UI 執行緒（Reanimated）；減少動態時直接到位。
 */
import { memo, useEffect, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { Check, X } from "lucide-react-native";
import { formatRelative } from "@paipai/core/dates";
import type { ID, Profile, QuizAnswer } from "@paipai/core/types";
import { haptics } from "@/lib/haptics";
import { palette, radii, shadow, useTheme } from "@/theme";
import { dur, ease, spring } from "@/theme/motion";
import { Avatar } from "@/ui/Avatar";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { tr, useLocale, useT } from "@/i18n";

export const LETTERS = ["A", "B", "C", "D", "E", "F"];

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return <View style={[styles.card, { backgroundColor: c.surface }, shadow("card", c.shadow), style]}>{children}</View>;
}

export const Bar = memo(function Bar({ ratio, color, height = 10, track }: { ratio: number; color: string; height?: number; track?: string }) {
  useLocale();
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const w = useSharedValue(reduce ? ratio : 0);
  useEffect(() => {
    w.value = reduce ? ratio : withSpring(ratio, spring.gentle);
  }, [ratio, reduce, w]);
  const style = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1, w.value)) * 100}%` }));
  return (
    <View style={{ height, borderRadius: height / 2, overflow: "hidden", backgroundColor: track ?? c.surfaceMuted }}>
      <Animated.View style={[{ height: "100%", borderRadius: height / 2, backgroundColor: color }, style]} />
    </View>
  );
});

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export const Ring = memo(function Ring({ ratio, color, size = 132, stroke = 12, children }: { ratio: number; color: string; size?: number; stroke?: number; children?: ReactNode }) {
  useLocale();
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const p = useSharedValue(reduce ? ratio : 0);
  useEffect(() => {
    p.value = reduce ? ratio : withTiming(Math.min(1, ratio), { duration: dur.slow * 2, easing: ease.standard });
  }, [ratio, reduce, p]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - p.value) }));
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={[StyleSheet.absoluteFill, { transform: [{ rotate: "-90deg" }] }]}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.surfaceMuted} strokeWidth={stroke} fill="none" />
        <AnimatedCircle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={len} animatedProps={props} />
      </Svg>
      {children}
    </View>
  );
});

export function Pill({ text, tone }: { text: string; tone: "sea" | "sun" | "leaf" | "coral" | "sand" }) {
  const t = {
    sea: { bg: palette.sea50, fg: palette.sea700 },
    sun: { bg: palette.sun100, fg: palette.sun700 },
    leaf: { bg: palette.leaf100, fg: palette.leaf600 },
    coral: { bg: palette.coral100, fg: palette.coral700 },
    sand: { bg: palette.sand200, fg: palette.ink700 },
  }[tone];
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      <Text variant="micro" style={{ color: t.fg }}>
        {text}
      </Text>
    </View>
  );
}

/** 選擇題的一個選項：字母圓圈＋文字；選到變天空藍（spring 縮放＋selection 觸感） */
export const ChoiceRow = memo(function ChoiceRow({ index, text, on, onPress }: { index: number; text: string; on: boolean; onPress: () => void }) {
  const { tr } = useT();
  const { c } = useTheme();
  return (
    <PressableScale
      haptic={false}
      scaleTo={0.97}
      onPress={() => {
        if (!on) haptics.select();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      accessibilityLabel={tr("quiz.optionText", { v: LETTERS[index], text })}
      style={[styles.choice, { backgroundColor: on ? palette.sea500 : c.surfaceMuted }, on && shadow("card", palette.sea600)]}
    >
      <View style={[styles.letter, { backgroundColor: c.surface }, !on && { borderWidth: StyleSheet.hairlineWidth * 2, borderColor: c.line }]}>
        <Text variant="callout" style={{ fontWeight: "800", color: on ? palette.sea600 : c.textMuted }}>
          {LETTERS[index]}
        </Text>
      </View>
      <Text variant="body" style={{ flex: 1, color: on ? "#fff" : c.text, fontWeight: on ? "700" : "400" }}>
        {text}
      </Text>
    </PressableScale>
  );
});

/** 對錯小圓 */
export function RightWrong({ right }: { right: boolean }) {
  const { tr } = useT();
  return (
    <View style={[styles.rw, { backgroundColor: right ? palette.leaf500 : palette.coral100 }]} accessibilityLabel={right ? tr("quiz.correct2") : tr("quiz.wrong")} accessible>
      {right ? <Check size={15} color="#fff" strokeWidth={3} /> : <X size={15} color={palette.coral700} strokeWidth={3} />}
    </View>
  );
}

/** 反思題大家的回答（小小的留言串） */
export function AnswerThread({ answers, profiles, me, empty = tr("quiz.nobodysWrittenAnythingYet") }: { answers: QuizAnswer[]; profiles: Map<ID, Profile>; me: ID; empty?: string }) {
  const { tr } = useT();
  const { c } = useTheme();
  if (!answers.length)
    return (
      <Text variant="caption" color="textMuted">
        {empty}
      </Text>
    );
  return (
    <View style={{ gap: 10 }}>
      {answers.map((a) => {
        const p = profiles.get(a.userId);
        const mine = a.userId === me;
        return (
          <View key={a.id} style={styles.thread}>
            <Avatar profile={p} size={30} />
            <View style={[styles.bubble, { backgroundColor: mine ? c.primarySoft : c.surfaceMuted }]}>
              <View style={styles.bubbleHead}>
                <Text variant="micro" style={{ color: c.text }} numberOfLines={1}>
                  {p?.displayName ?? tr("common.buddy")}
                  {mine ? tr("quiz.me") : ""}
                </Text>
                <Text variant="micro" color="textFaint" style={{ fontWeight: "500" }}>
                  {formatRelative(a.createdAt)}
                </Text>
              </View>
              <Text variant="callout" style={{ marginTop: 2, lineHeight: 22 }}>
                {a.text}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radii.card, padding: 18 },
  pill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: radii.pill, alignSelf: "flex-start" },
  choice: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 58, paddingHorizontal: 14, paddingVertical: 12, borderRadius: radii.lg },
  letter: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  rw: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  thread: { flexDirection: "row", gap: 10 },
  bubble: { flex: 1, borderRadius: radii.lg, borderTopLeftRadius: 6, paddingHorizontal: 12, paddingVertical: 8 },
  bubbleHead: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
});
