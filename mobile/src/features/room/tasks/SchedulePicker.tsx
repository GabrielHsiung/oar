import { memo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";
import { todayKey } from "@paipai/core/dates";
import { radii, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { DatePickRow, OptionCard, Stepper } from "../form";
import { CHIP_ORDER, DAY_NAMES, SCHEDULE_OPTIONS, type ScheduleValue } from "./schedule";
import { useT } from "@/i18n";

/** 什麼時候做（allowOnce：顯示「這天就好」，放第一個、整列寬） */
export const SchedulePicker = memo(function SchedulePicker({
  value,
  onChange,
  allowOnce = true,
  accent,
  from,
  to,
  lockedKinds = [],
  onLocked,
}: {
  /** 免費版不能選的排程（每週指定幾天、一週幾次＝Plus）；點了呼叫 onLocked */
  lockedKinds?: string[];
  onLocked?: () => void;
  value: ScheduleValue;
  onChange: (v: ScheduleValue) => void;
  allowOnce?: boolean;
  accent?: string;
  from?: string;
  to?: string;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const set = (patch: Partial<ScheduleValue>) => onChange({ ...value, ...patch });
  const opts = SCHEDULE_OPTIONS.filter((o) => allowOnce || o.kind !== "once");
  return (
    <Animated.View layout={LinearTransition.duration(dur.base)}>
      <View style={styles.grid}>
        {opts.map((o) => (
          <OptionCard
            key={o.kind}
            title={o.label}
            hint={o.hint}
            emoji={o.emoji}
            on={value.kind === o.kind}
            accent={accent}
            locked={lockedKinds.includes(o.kind) && value.kind !== o.kind}
            onPress={() => (lockedKinds.includes(o.kind) && value.kind !== o.kind ? onLocked?.() : set(o.kind === "once" && !value.date ? { kind: o.kind, date: todayKey() } : { kind: o.kind }))}
            style={o.kind === "once" ? styles.full : styles.half}
          />
        ))}
      </View>
      {value.kind === "once" && (
        <Animated.View entering={FadeIn.duration(dur.fast)} exiting={FadeOut.duration(120)} style={{ marginTop: 10 }}>
          <DatePickRow value={value.date ?? todayKey()} onChange={(date) => set({ date })} from={from} to={to} accent={accent} />
        </Animated.View>
      )}
      {value.kind === "days" && (
        <Animated.View entering={FadeIn.duration(dur.fast)} style={styles.days}>
          {CHIP_ORDER.map((d) => {
            const on = value.days.includes(d);
            return (
              <PressableScale
                key={d}
                haptic="select"
                onPress={() => set({ days: on ? value.days.filter((x) => x !== d) : [...value.days, d] })}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={tr("roomTasks.weekdayLong", { v: DAY_NAMES[d] })}
                style={[styles.day, { backgroundColor: on ? (accent ?? c.primary) : c.surfaceMuted }]}
              >
                <Text variant="bodyStrong" style={{ color: on ? "#fff" : c.text }}>
                  {DAY_NAMES[d]}
                </Text>
              </PressableScale>
            );
          })}
        </Animated.View>
      )}
      {value.kind === "perWeek" && (
        <Animated.View entering={FadeIn.duration(dur.fast)} style={[styles.perWeek, { backgroundColor: c.surfaceMuted }]}>
          <Text variant="bodyStrong">{tr("roomTasks.daysPerWeek")}</Text>
          <Stepper value={value.perWeek} onChange={(perWeek) => set({ perWeek })} min={1} max={6} suffix={tr("common.days")} />
        </Animated.View>
      )}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  full: { width: "100%" },
  half: { flexBasis: "48%", flexGrow: 1 },
  days: { flexDirection: "row", justifyContent: "space-between", marginTop: 10 },
  day: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  perWeek: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10, borderRadius: radii.lg, paddingHorizontal: 14, paddingVertical: 8 },
});
