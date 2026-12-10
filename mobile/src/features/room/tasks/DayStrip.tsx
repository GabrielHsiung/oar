import { memo, useCallback, useEffect, useMemo, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { addDays, diffDays, eachDay, fromDateKey } from "@paipai/core/dates";
import { dayStatus } from "@paipai/core/selectors";
import type { DateKey, PrototypeState, Room } from "@paipai/core/types";
import { palette, radii, useTheme } from "@/theme";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { DAY_NAMES } from "./schedule";
import { useT } from "@/i18n";

/** 整段旅程：開始日到結束日；沒有結束日就到今天之後 14 天 */
export function journeyDays(room: Room, today: DateKey): DateKey[] {
  const last = room.endDate ?? addDays(today > room.startDate ? today : room.startDate, 14);
  if (last < room.startDate) return [room.startDate];
  return eachDay(room.startDate, last);
}

export function defaultDay(days: DateKey[], today: DateKey): DateKey {
  if (days.includes(today)) return today;
  return today < days[0] ? days[0] : days[days.length - 1];
}

type Mark = "done" | "some" | "rest" | "none";
const ITEM_W = 54;

/**
 * 日期條（RN-UX §6.3）：橫捲整段旅程，日期下的點點：全部完成＝sun 實心、有做＝sun 半、休息＝🌙、其他＝無。
 * 沒有任何「錯過」標示。未來的日子可以點來預覽。
 */
export const DayStrip = memo(function DayStrip({
  state,
  room,
  today,
  value,
  onChange,
  accent,
}: {
  state: PrototypeState;
  room: Room;
  today: DateKey;
  value: DateKey;
  onChange: (d: DateKey) => void;
  accent: string;
}) {
  const { tr, locale } = useT();
  const { c } = useTheme();
  const days = useMemo(() => journeyDays(room, today), [room, today]);
  const me = state.currentUserId;
  const marks = useMemo(() => {
    const out = new Map<DateKey, Mark>();
    for (const d of days) {
      if (d > today) continue;
      const st = dayStatus(state, room.id, me, d);
      out.set(d, st.allDone ? "done" : st.doneCount > 0 || st.anyActivity ? "some" : st.resting ? "rest" : "none");
    }
    return out;
  }, [state, room.id, me, days, today]);

  const ref = useRef<FlashListRef<DateKey>>(null);
  const index = Math.max(0, days.indexOf(value));
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    ref.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
  }, [index]);

  const renderItem = useCallback(
    ({ item: d }: { item: DateKey }) => {
      const on = d === value;
      const isToday = d === today;
      const mark = marks.get(d) ?? "none";
      const n = diffDays(room.startDate, d) + 1;
      return (
        <PressableScale
          haptic="select"
          onPress={() => onChange(d)}
          accessibilityRole="tab"
          accessibilityState={{ selected: on }}
          accessibilityLabel={tr("roomTasks.day", { n, v: fromDateKey(d).getMonth() + 1, date: fromDateKey(d).getDate(), v2: mark === "done" ? tr("roomTasks.allDone") : mark === "some" ? tr("roomTasks.didSome") : "" })}
          style={[
            styles.day,
            { backgroundColor: on ? accent : isToday ? c.primarySoft : c.surface, borderColor: on ? accent : c.line },
          ]}
        >
          <Text variant="micro" style={{ color: on ? "rgba(255,255,255,0.85)" : c.textMuted, fontSize: 10 }}>
            {isToday ? tr("common.today") : tr("roomTasks.weekdayShort", { v: DAY_NAMES[fromDateKey(d).getDay()] })}
          </Text>
          <Text variant="bodyStrong" tabular style={{ color: on ? "#fff" : d > today ? c.textMuted : c.text, fontSize: 17 }}>
            {fromDateKey(d).getDate()}
          </Text>
          <View style={styles.markBox}>
            {mark === "done" && <View style={[styles.dot, { backgroundColor: palette.sun400 }]} />}
            {mark === "some" && <View style={[styles.dot, { backgroundColor: palette.sun400, opacity: 0.45 }]} />}
            {mark === "rest" && <Text style={{ fontSize: 8, lineHeight: 10 }}>🌙</Text>}
          </View>
        </PressableScale>
      );
    },
    [value, today, marks, room.startDate, onChange, accent, c, tr],
  );

  return (
    <View style={{ height: 76 }}>
      <FlashList
        ref={ref}
        horizontal
        data={days}
        extraData={`${value}|${marks.size}|${accent}|${locale}`}
        keyExtractor={(d) => d}
        renderItem={renderItem}
        initialScrollIndex={Math.max(0, index - 2)}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16 }}
        ItemSeparatorComponent={Sep}
      />
    </View>
  );
});

const Sep = () => <View style={{ width: 6 }} />;

const styles = StyleSheet.create({
  day: { width: ITEM_W, height: 70, borderRadius: radii.md, alignItems: "center", justifyContent: "center", borderWidth: 1, gap: 1 },
  markBox: { height: 10, alignItems: "center", justifyContent: "center" },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
