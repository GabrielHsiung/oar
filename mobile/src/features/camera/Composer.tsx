import { memo, useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeOut, interpolate, useAnimatedStyle } from "react-native-reanimated";
import { useKeyboardState, useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import { Check, Minus, Plus, Send } from "lucide-react-native";
import type { ChecklistItem } from "@paipai/core/types";
import { palette, radii } from "@/theme";
import { dur } from "@/theme/motion";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { CAPTION_MAX } from "./TextCard";
import { feel } from "./feel";
import { useT } from "@/i18n";

/**
 * 預覽時的一句話膠囊＋（鍵盤開著時）送出鍵（docs/RN-UX.md §5.1 步驟 3）。
 * 平常貼在方框下緣；鍵盤出現時跟著鍵盤上移（UI 執行緒，react-native-keyboard-controller），方框不動。
 * 文字模式不顯示膠囊（字直接打在卡片上），只留貼在鍵盤上的送出鍵。
 *
 * gap：膠囊底到螢幕底的距離（layout.belowFrame＋內距），用來算鍵盤要把它推多高。
 */
export const CaptionBar = memo(function CaptionBar({
  value,
  onChange,
  placeholder,
  sendColor,
  sendInk,
  gap,
  bottom,
  showInput,
  onSend,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  sendColor: string;
  sendInk: string;
  gap: number;
  bottom: number;
  showInput: boolean;
  onSend: () => void;
}) {
  const { tr } = useT();
  const kb = useReanimatedKeyboardAnimation();
  const open = useKeyboardState((s) => s.isVisible);
  const lift = useAnimatedStyle(() => {
    const h = Math.abs(kb.height.value);
    return { transform: [{ translateY: -Math.max(0, h - gap + 10) }] };
  });
  const sendStyle = useAnimatedStyle(() => ({
    opacity: kb.progress.value,
    transform: [{ scale: interpolate(kb.progress.value, [0, 1], [0.6, 1]) }],
  }));

  return (
    <Animated.View pointerEvents="box-none" style={[styles.bar, { bottom }, lift]}>
      {showInput ? (
        <View style={styles.pill}>
          <TextInput
            value={value}
            onChangeText={(t) => onChange(Array.from(t).slice(0, CAPTION_MAX).join(""))}
            placeholder={placeholder}
            placeholderTextColor="rgba(255,255,255,0.78)"
            returnKeyType="send"
            submitBehavior="submit"
            onSubmitEditing={onSend}
            maxLength={CAPTION_MAX * 2}
            accessibilityLabel={tr("camera.saySomething")}
            style={styles.input}
            maxFontSizeMultiplier={1.3}
          />
        </View>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      <Animated.View style={sendStyle} pointerEvents={open ? "auto" : "none"}>
        <PressableScale onPress={onSend} haptic={false} scaleTo={0.9} accessibilityLabel={tr("common.send")} style={[styles.send, { backgroundColor: sendColor }]}>
          <Send size={20} color={sendInk} strokeWidth={2.5} />
        </PressableScale>
      </Animated.View>
    </Animated.View>
  );
});

/**
 * 數量型：「＋1 章」膠囊（docs/RN-UX.md §5.1 步驟 4）。點數字直接輸入（數字鍵盤，不用按 29 下），
 * 左右 −／＋ 可長按連續加。
 */
export const AmountPill = memo(function AmountPill({ value, unit, onChange }: { value: number; unit: string; onChange: (n: number) => void }) {
  const { tr } = useT();
  const [text, setText] = useState(String(value));
  const [editing, setEditing] = useState(false);
  const repeat = useRef<ReturnType<typeof setInterval> | null>(null);
  const valRef = useRef(value);
  valRef.current = value;
  useEffect(() => {
    if (!editing) setText(String(value));
  }, [value, editing]);
  useEffect(
    () => () => {
      if (repeat.current) clearInterval(repeat.current);
    },
    [],
  );

  const clamp = (n: number) => Math.min(9999, Math.max(1, Math.floor(n)));
  const step = (d: number) => {
    const n = clamp(valRef.current + d);
    if (n !== valRef.current) {
      feel.select();
      onChange(n);
    }
  };
  const startRepeat = (d: number) => {
    if (repeat.current) clearInterval(repeat.current);
    repeat.current = setInterval(() => step(d), 90);
  };
  const stopRepeat = () => {
    if (repeat.current) clearInterval(repeat.current);
    repeat.current = null;
  };

  return (
    <Animated.View entering={FadeIn.duration(dur.fast)} exiting={FadeOut.duration(dur.instant)} style={styles.amount}>
      <PressableScale onPress={() => step(-1)} onLongPress={() => startRepeat(-1)} onPressOut={stopRepeat} delayLongPress={350} haptic={false} hitSlop={6} accessibilityLabel={tr("camera.less")} style={styles.amountBtn}>
        <Minus size={16} color={palette.white} strokeWidth={2.8} />
      </PressableScale>
      <View style={styles.amountMid}>
        <Text style={styles.plus}>{tr("camera.plusSign")}</Text>
        <TextInput
          value={text}
          onFocus={() => setEditing(true)}
          onBlur={() => {
            setEditing(false);
            const n = clamp(Number(text) || 1);
            onChange(n);
            setText(String(n));
          }}
          onChangeText={(t) => {
            const digits = t.replace(/[^0-9]/g, "").slice(0, 4);
            setText(digits);
            const n = Number(digits);
            if (n >= 1) onChange(clamp(n));
          }}
          keyboardType="number-pad"
          selectTextOnFocus
          accessibilityLabel={tr("camera.howMuchThisTime", { unit })}
          style={styles.amountInput}
          maxFontSizeMultiplier={1.2}
        />
        <Text style={styles.unit} numberOfLines={1}>
          {unit}
        </Text>
      </View>
      <PressableScale onPress={() => step(1)} onLongPress={() => startRepeat(1)} onPressOut={stopRepeat} delayLongPress={350} haptic={false} hitSlop={6} accessibilityLabel={tr("camera.more")} style={styles.amountBtn}>
        <Plus size={16} color={palette.white} strokeWidth={2.8} />
      </PressableScale>
    </Animated.View>
  );
});

/**
 * 清單型：拍完選要勾哪一項（docs/RN-UX.md §5.1 步驟 5、QA UX#1）。預設「下一個還沒勾的」；可以改選或「只分享」。
 * pick＝項目 id；null＝只分享。
 */
export const ChecklistPicker = memo(function ChecklistPicker({
  items,
  pick,
  onPick,
}: {
  items: ChecklistItem[];
  pick: string | null;
  onPick: (id: string | null) => void;
}) {
  const { tr } = useT();
  return (
    <Animated.View entering={FadeIn.duration(dur.fast)} exiting={FadeOut.duration(dur.instant)} style={styles.listWrap}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
        {items.map((it) => (
          <Chip key={it.id} label={it.title} on={pick === it.id} onPress={() => onPick(it.id)} />
        ))}
        <Chip label={tr("camera.justShare")} on={pick === null} onPress={() => onPick(null)} />
      </ScrollView>
    </Animated.View>
  );
});

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <PressableScale
      onPress={() => {
        feel.select();
        onPress();
      }}
      haptic={false}
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      style={[styles.chip, on && styles.chipOn]}
    >
      {on && <Check size={14} color={palette.ink900} strokeWidth={3} />}
      <Text variant="caption" numberOfLines={1} style={{ color: on ? palette.ink900 : palette.white, fontWeight: "700", maxWidth: 140 }}>
        {label}
      </Text>
    </PressableScale>
  );
}

const glass = "rgba(12,24,36,0.48)";

const styles = StyleSheet.create({
  bar: { position: "absolute", left: 24, right: 24, flexDirection: "row", alignItems: "center", gap: 8 },
  pill: { flex: 1, height: 46, borderRadius: radii.pill, backgroundColor: glass, justifyContent: "center", paddingHorizontal: 18 },
  input: { color: palette.white, fontSize: 16, fontWeight: "600", textAlign: "center", padding: 0 },
  send: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  amount: { position: "absolute", right: 14, top: 14, height: 42, flexDirection: "row", alignItems: "center", borderRadius: radii.pill, backgroundColor: glass, paddingHorizontal: 2 },
  amountBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  amountMid: { flexDirection: "row", alignItems: "center", paddingHorizontal: 2 },
  plus: { color: palette.white, fontSize: 15, fontWeight: "700" },
  amountInput: { color: palette.white, fontSize: 17, fontWeight: "800", minWidth: 24, textAlign: "center", padding: 0, fontVariant: ["tabular-nums"] },
  unit: { color: palette.white, fontSize: 14, fontWeight: "700", maxWidth: 60, marginLeft: 2 },
  listWrap: { position: "absolute", left: 0, right: 0, top: 66 },
  list: { paddingHorizontal: 14, gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 4, height: 34, paddingHorizontal: 12, borderRadius: radii.pill, backgroundColor: glass },
  chipOn: { backgroundColor: palette.sun400 },
});
