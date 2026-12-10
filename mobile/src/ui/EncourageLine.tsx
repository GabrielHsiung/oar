import { memo, useCallback, useMemo, useState } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { FadeIn, FadeOut, LinearTransition, useReducedMotion } from "react-native-reanimated";
import { useMMKVObject } from "react-native-mmkv";
import { todayKey } from "@paipai/core/dates";
import { DEFAULT_ENCOURAGE_PREFS, pickEncouragement, type EncourageContext, type EncouragePrefs } from "@paipai/core/encourage";
import { useAuth } from "@/lib/auth";
import { haptics } from "@/lib/haptics";
import { storage } from "@/lib/storage";
import { dur } from "@/theme/motion";
import { PressableScale } from "./PressableScale";
import { Text } from "./Text";
import { useT } from "@/i18n";

/**
 * 每日一句（docs/RN-UX.md 附錄）：輕輕的一行白話鼓勵，點一下才淡入和合本經文＋出處。
 * - 同一天、同情境、同一個人固定同一句（core 的 pickEncouragement）；salt 可讓同一天不同場合換句（例如 session id）。
 * - 偏好存在裝置 MMKV `oar:encourage` = { enabled, showVerse }，預設都開。關掉時整行不出現（回傳 null）。
 * - 不跳通知、不彈窗；一次只出現一句。
 *
 *   <EncourageLine ctx="daily" />                 // 連續天數面板底部
 *   <EncourageLine ctx="focus" salt={session.id} tone="light" />  // 計時中（深色背景用 light）
 */
export const ENCOURAGE_PREFS_KEY = "oar:encourage";

/** 讀寫偏好（設定 › 每日一句 用） */
export function useEncouragePrefs(): [EncouragePrefs, (patch: Partial<EncouragePrefs>) => void] {
  const [raw, setRaw] = useMMKVObject<Partial<EncouragePrefs>>(ENCOURAGE_PREFS_KEY, storage);
  const prefs = useMemo<EncouragePrefs>(() => ({ ...DEFAULT_ENCOURAGE_PREFS, ...(raw ?? {}) }), [raw]);
  const update = useCallback((patch: Partial<EncouragePrefs>) => setRaw((cur) => ({ ...DEFAULT_ENCOURAGE_PREFS, ...(cur ?? {}), ...patch })), [setRaw]);
  return [prefs, update];
}

export const EncourageLine = memo(function EncourageLine({
  ctx,
  salt = "",
  tone = "default",
  align = "center",
  style,
}: {
  ctx: EncourageContext;
  salt?: string;
  /** light＝深色背景（相機、限時動態）上的白字 */
  tone?: "default" | "light";
  align?: "center" | "left";
  style?: StyleProp<ViewStyle>;
}) {
  const { tr, locale } = useT();
  const { userId } = useAuth();
  const [prefs] = useEncouragePrefs();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const day = todayKey();
  const e = useMemo(() => pickEncouragement(ctx, day, userId ?? "", salt), [ctx, day, userId, salt, locale]);

  if (!prefs.enabled) return null;

  const light = tone === "light";
  const main = light ? { color: "rgba(255,255,255,0.92)" } : undefined;
  const sub = light ? { color: "rgba(255,255,255,0.7)" } : undefined;
  const textAlign = align === "center" ? "center" : "left";

  const body = (
    <Animated.View layout={reduce ? undefined : LinearTransition.duration(dur.base)} style={[styles.wrap, { alignItems: align === "center" ? "center" : "flex-start" }]}>
      <Text variant="callout" color="textMuted" align={textAlign} style={[styles.line, main]}>
        {e.text}
      </Text>
      {open && prefs.showVerse && (
        <Animated.View entering={FadeIn.duration(dur.base)} exiting={FadeOut.duration(dur.fast)} style={{ alignItems: align === "center" ? "center" : "flex-start" }}>
          <Text variant="caption" color="textMuted" align={textAlign} style={[styles.verse, sub]}>
            {tr("ui.quotedVerse", { verse: e.verse })}</Text>
          <Text variant="micro" color="textFaint" align={textAlign} style={[styles.ref, sub]}>
            {e.ref}
          </Text>
        </Animated.View>
      )}
    </Animated.View>
  );

  if (!prefs.showVerse) return <View style={style}>{body}</View>;

  return (
    <PressableScale
      haptic={false}
      scaleTo={0.98}
      hitSlop={8}
      onPress={() => {
        haptics.select();
        setOpen((v) => !v);
      }}
      accessibilityRole="button"
      accessibilityLabel={open ? tr("ui.a11yWithVerse", { text: e.text, verse: e.verse, ref: e.ref }) : tr("ui.tapToSeeTheSource", { text: e.text })}
      accessibilityState={{ expanded: open }}
      style={style}
    >
      {body}
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  wrap: { gap: 4, maxWidth: 320 },
  line: { fontStyle: "italic" },
  verse: { lineHeight: 19 },
  ref: { marginTop: 2, fontWeight: "600", letterSpacing: 0.3 },
});
