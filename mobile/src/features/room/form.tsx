/**
 * 房間表單的小零件（任務表單、建房精靈、房間設定共用）：
 * Chip（可選膠囊）、OptionCard（大選項卡）、Stepper（－ 數字 ＋）、Field（輸入框；放在 Sheet 裡用 BottomSheetTextInput）、
 * DatePickRow（橫捲日期膠囊）、SectionLabel。
 */
import { forwardRef, memo, useMemo, useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, TextInput, View, type StyleProp, type TextInputInstance, type TextInputProps, type ViewStyle } from "react-native";
import { SheetTextInput as BottomSheetTextInput } from "@/ui/Sheet";
import { Minus, Plus } from "lucide-react-native";
import { addDays, todayKey } from "@paipai/core/dates";
import type { DateKey } from "@paipai/core/types";
import { radii, shadow, useTheme } from "@/theme";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { DAY_NAMES, shortDate } from "./tasks/schedule";
import { fromDateKey } from "@paipai/core/dates";
import { useLocale, useT } from "@/i18n";

export const SectionLabel = memo(function SectionLabel({ children, style, right }: { children: ReactNode; style?: StyleProp<ViewStyle>; right?: ReactNode }) {
  useLocale();
  return (
    <View style={[styles.sectionRow, style]}>
      <Text variant="caption" color="textMuted" style={{ fontWeight: "700" }}>
        {children}
      </Text>
      {right}
    </View>
  );
});

export const Chip = memo(function Chip({
  label,
  on,
  onPress,
  accent,
  disabled,
  style,
  testID,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
  accent?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  useLocale();
  const { c } = useTheme();
  const a = accent ?? c.primary;
  return (
    <PressableScale
      haptic="select"
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected: on, disabled }}
      accessibilityLabel={label}
      testID={testID}
      style={[styles.chip, { backgroundColor: on ? a : c.surfaceMuted }, style]}
    >
      <Text variant="callout" style={{ fontWeight: on ? "800" : "600", color: on ? "#fff" : c.text }}>
        {label}
      </Text>
    </PressableScale>
  );
});

export const OptionCard = memo(function OptionCard({
  title,
  hint,
  emoji,
  on,
  onPress,
  accent,
  locked,
  style,
  testID,
}: {
  testID?: string;
  title: string;
  hint?: string;
  emoji?: string;
  on: boolean;
  onPress: () => void;
  accent?: string;
  locked?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const a = accent ?? c.primary;
  return (
    <PressableScale
      haptic="select"
      scaleTo={0.97}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      accessibilityLabel={`${title}${hint ? tr("room.commaHint", { hint }) : ""}${locked ? tr("room.plus") : ""}`}
      testID={testID}
      style={[
        styles.option,
        { backgroundColor: on ? a : c.surface, borderColor: on ? a : c.line },
        on && shadow("card", c.shadow),
        style,
      ]}
    >
      {!!emoji && <Text style={{ fontSize: 22, lineHeight: 28 }}>{emoji}</Text>}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="bodyStrong" style={{ color: on ? "#fff" : c.text, fontSize: 15 }} numberOfLines={1}>
          {title}
          {locked ? "  ✨Plus" : ""}
        </Text>
        {!!hint && (
          <Text variant="caption" style={{ color: on ? "rgba(255,255,255,0.85)" : c.textMuted }} numberOfLines={2}>
            {hint}
          </Text>
        )}
      </View>
    </PressableScale>
  );
});

export const Stepper = memo(function Stepper({
  value,
  onChange,
  min = 0,
  max = 100000,
  step = 1,
  suffix,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  return (
    <View style={styles.stepper}>
      <PressableScale
        haptic="select"
        disabled={value <= min}
        onPress={() => onChange(Math.max(min, value - step))}
        accessibilityLabel={tr("room.less")}
        style={[styles.stepBtn, { backgroundColor: c.surfaceMuted }]}
      >
        <Minus size={18} color={c.text} />
      </PressableScale>
      <Text variant="headline" tabular style={{ minWidth: 64, textAlign: "center" }} accessibilityLiveRegion="polite">
        {value}
        {suffix ? <Text variant="caption" color="textMuted">{` ${suffix}`}</Text> : null}
      </Text>
      <PressableScale
        haptic="select"
        disabled={value >= max}
        onPress={() => onChange(Math.min(max, value + step))}
        accessibilityLabel={tr("room.more")}
        style={[styles.stepBtn, { backgroundColor: c.surfaceMuted }]}
      >
        <Plus size={18} color={c.text} />
      </PressableScale>
    </View>
  );
});

type FieldProps = TextInputProps & { inSheet?: boolean; invalid?: boolean; counter?: number; big?: boolean };

/** 輸入框：聚焦藍框；inSheet 時用 BottomSheetTextInput（鍵盤跟著 Sheet 走） */
export const Field = forwardRef<TextInputInstance, FieldProps>(function Field({ inSheet, invalid, counter, big, style, onFocus, onBlur, value, maxLength, multiline, ...rest }, ref) {
  useLocale();
  const { c } = useTheme();
  const [focused, setFocused] = useState(false);
  const Input = (inSheet ? BottomSheetTextInput : TextInput) as unknown as typeof TextInput;
  return (
    <View>
      <Input
        ref={ref}
        placeholderTextColor={c.textFaint}
        selectionColor={c.primary}
        cursorColor={c.primary}
        value={value}
        maxLength={maxLength}
        multiline={multiline}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          styles.field,
          big && { fontSize: 20, fontWeight: "700", height: 60 },
          multiline && { height: undefined, minHeight: 96, paddingTop: 14, paddingBottom: 14, textAlignVertical: "top" },
          { color: c.text, backgroundColor: c.surface, borderColor: invalid ? c.danger : focused ? c.primary : c.line },
          style,
        ]}
      />
      {counter !== undefined && maxLength !== undefined && (
        <Text variant="micro" color="textFaint" style={styles.counter} tabular>
          {counter}/{maxLength}
        </Text>
      )}
    </View>
  );
});

/** 橫捲日期膠囊（前後各幾天）：選一天 */
export const DatePickRow = memo(function DatePickRow({
  value,
  onChange,
  from,
  to,
  accent,
}: {
  value: DateKey;
  onChange: (d: DateKey) => void;
  from?: DateKey;
  to?: DateKey;
  accent?: string;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const today = todayKey();
  const days = useMemo(() => {
    const start = from ?? addDays(today, -7);
    const end = to ?? addDays(today, 60);
    const out: DateKey[] = [];
    for (let d = start, i = 0; d <= end && i < 400; d = addDays(d, 1), i++) out.push(d);
    return out;
  }, [from, to, today]);
  const initialIndex = Math.max(0, days.indexOf(value) - 2);
  const a = accent ?? c.primary;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
      contentOffset={{ x: initialIndex * 60, y: 0 }}
    >
      {days.map((d) => {
        const on = d === value;
        const wd = fromDateKey(d).getDay();
        return (
          <PressableScale
            key={d}
            haptic="select"
            onPress={() => onChange(d)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={tr("room.dateWeekday", { shortDate: shortDate(d), v: DAY_NAMES[wd] })}
            style={[styles.dateChip, { backgroundColor: on ? a : c.surfaceMuted }]}
          >
            <Text variant="micro" style={{ color: on ? "#fff" : c.textMuted }}>
              {d === today ? tr("common.today") : tr("room.weekdayShort", { v: DAY_NAMES[wd] })}
            </Text>
            <Text variant="bodyStrong" tabular style={{ color: on ? "#fff" : c.text, fontSize: 15 }}>
              {shortDate(d)}
            </Text>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 18, marginBottom: 8 },
  chip: { height: 40, paddingHorizontal: 16, borderRadius: radii.pill, alignItems: "center", justifyContent: "center" },
  option: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 60, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radii.lg, borderWidth: 1.5 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 10 },
  stepBtn: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  field: { height: 52, borderRadius: radii.lg, borderWidth: 1.5, paddingHorizontal: 16, fontSize: 16 },
  counter: { position: "absolute", right: 12, bottom: -16 },
  dateChip: { width: 52, height: 56, borderRadius: radii.md, alignItems: "center", justifyContent: "center", gap: 2 },
});
