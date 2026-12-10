/**
 * 連續天數面板 StreakSheet（RN-UX §5.10；網頁 streak/StreakSheet.tsx 的原生版）。
 * 大火苗＋天數、最近 7 天點點（完成＝sun 實心、休息＝淡藍、其他＝空心灰，沒有紅色）、
 * 下一個里程碑「再 2 天解鎖拍拍戴墨鏡」、規則、最底下每日一句（ctx daily）。
 * 斷掉後：「上次連續 12 天，很棒！今天重新點火吧 🔥」——不顯示「你失去了…」。
 *
 *   <StreakSheet roomId={roomId} open={open} onClose={() => setOpen(false)} />
 */
import { memo, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { Check, CircleDashed, Moon } from "lucide-react-native";
import { addDays, fromDateKey, todayKey } from "@paipai/core/dates";
import { dayStatus, getRoom, roomStreak, STREAK_MILESTONES, type DayStatus } from "@paipai/core/selectors";
import type { DateKey, ID, PrototypeState } from "@paipai/core/types";
import { palette, radii, shadow, useTheme } from "@/theme";
import { EncourageLine } from "@/ui/EncourageLine";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { useSocialStore } from "./bridge";
import { Flame } from "./Flame";
import { localized, tr, useT } from "@/i18n";

export type WeekDayKind = "done" | "rest" | "open" | "pending" | "none";

const WEEKDAY = localized(() => [tr("common.sun"), tr("common.mon"), tr("common.tue"), tr("common.wed"), tr("common.thu"), tr("common.fri"), tr("common.sat")]);

/** 那天算進連續天數嗎（和網頁 streak-celebrate dayCounts 一樣） */
export function dayCounts(st: DayStatus): boolean {
  return st.doneCount > 0 || (st.total === 0 && st.anyActivity);
}

/** 最近 7 天（含今天）每天的狀態；沒做的日子是「open」（空心灰），不是錯過 */
export function lastWeek(s: PrototypeState, roomId: ID, userId: ID = s.currentUserId): { date: DateKey; kind: WeekDayKind }[] {
  const room = getRoom(s, roomId);
  const today = todayKey();
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6);
    if (!room || date < room.startDate || (room.endDate !== null && date > room.endDate)) return { date, kind: "none" as const };
    const st = dayStatus(s, roomId, userId, date);
    let kind: WeekDayKind;
    if (dayCounts(st)) kind = "done";
    else if (st.resting || st.total === 0) kind = "rest";
    else if (date === today) kind = "pending";
    else kind = "open";
    return { date, kind };
  });
}

/** 斷掉之前那一段有幾天（只在今天是 0 時用） */
function previousRun(s: PrototypeState, roomId: ID): number {
  const room = getRoom(s, roomId);
  if (!room) return 0;
  // 往回找最近一個有算進去的日子，從那天往回數
  for (let d = addDays(todayKey(), -1), i = 0; d >= room.startDate && i < 60; d = addDays(d, -1), i++) {
    if (dayCounts(dayStatus(s, roomId, s.currentUserId, d))) return roomStreak(s, roomId, s.currentUserId, d);
  }
  return 0;
}

/** 里程碑「變身」（3 墨鏡、7 頭帶、30 披風、100 皇冠；其餘補上可愛的小配件） */
export const MILESTONE_LOOK: Record<number, string> = localized(() => ({
  3: tr("social.sunglasses"),
  7: tr("social.headband"),
  14: tr("social.scarf"),
  21: tr("social.littleStar"),
  30: tr("social.cape"),
  50: tr("social.goldMedal"),
  100: tr("social.crown"),
  200: tr("social.rainbowRide"),
  365: tr("social.throne"),
}));

export const StreakSheet = memo(function StreakSheet({ roomId, open, onClose }: { roomId: ID | null; open: boolean; onClose: () => void }) {
  const { tr, locale } = useT();
  const { c } = useTheme();
  const { state } = useSocialStore();
  const info = useMemo(() => {
    if (!state || !roomId) return null;
    const room = getRoom(state, roomId);
    if (!room) return null;
    const days = roomStreak(state, room.id);
    const week = lastWeek(state, room.id);
    const lit = week[week.length - 1]?.kind === "done";
    const next = STREAK_MILESTONES.find((m) => m > days) ?? null;
    const before = days === 0 ? previousRun(state, room.id) : 0;
    return { room, days, week, lit, next, before };
  }, [state, roomId, locale]);

  return (
    <Sheet open={open} onClose={onClose}>
      <Text variant="headline" style={{ marginTop: 4, marginBottom: 14 }}>
        {tr("social.streak")}
      </Text>
      {info && (
        <View>
          <View style={[styles.hero, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
            <View style={[styles.flameBox, { backgroundColor: info.lit ? palette.sun100 : c.surfaceMuted }]}>
              <Flame lit={info.lit} size={42} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="title" tabular style={{ fontSize: 26, lineHeight: 32 }}>
                {tr("social.dayStreak", { days: info.days })}</Text>
              <Text variant="caption" color="textMuted" numberOfLines={2}>
                {info.room.name} ·{" "}
                {info.lit
                  ? tr("social.todaysFlameIsLit")
                  : info.days > 0
                    ? tr("social.finishATaskTodayTo")
                    : info.before > 1
                      ? tr("social.lastStreakWasDaysAmazing", { before: info.before })
                      : tr("social.finishATaskTodayTo2")}
              </Text>
            </View>
          </View>

          <Text variant="caption" style={styles.label}>
            {tr("social.last7Days")}
          </Text>
          <View style={styles.week}>
            {info.week.map(({ date, kind }) => (
              <WeekDot key={date} date={date} kind={kind} />
            ))}
          </View>

          {info.next && (
            <View style={[styles.next, { backgroundColor: c.primarySoft }]}>
              <Text style={{ fontSize: 18 }}>🦭</Text>
              <Text variant="callout" style={{ flex: 1, color: palette.sea700, fontWeight: "600" }}>
                {tr("social.moreDaysToUnlockPaipais", { v: info.next - info.days, v2: MILESTONE_LOOK[info.next] ?? tr("social.newLook") })}
              </Text>
            </View>
          )}

          <View style={styles.rules}>
            <Rule icon={<Check size={16} strokeWidth={2.4} color={palette.ink700} />} text={tr("social.finishAtLeastOneScheduled")} />
            <Rule icon={<Moon size={16} strokeWidth={2.4} color={palette.ink700} />} text={tr("social.restDaysAndDaysWith")} />
            <Rule icon={<CircleDashed size={16} strokeWidth={2.4} color={palette.ink700} />} text={tr("social.notDoneYetTodayIt")} />
          </View>
          <Text variant="caption" color="textMuted" style={{ marginTop: 10 }}>
            {tr("social.eachRoomCountsSeparatelyEveryone")}
          </Text>
          <EncourageLine ctx="daily" style={{ marginTop: 22, alignSelf: "center" }} />
        </View>
      )}
    </Sheet>
  );
});

const WeekDot = memo(function WeekDot({ date, kind }: { date: DateKey; kind: WeekDayKind }) {
  const { tr } = useT();
  const { c } = useTheme();
  const today = date === todayKey();
  const style =
    kind === "done"
      ? { backgroundColor: palette.sun400 }
      : kind === "rest"
        ? { backgroundColor: palette.sea100 }
        : kind === "pending"
          ? { borderWidth: 2, borderStyle: "dashed" as const, borderColor: palette.sea300, backgroundColor: c.surface }
          : kind === "open"
            ? { borderWidth: 1.5, borderColor: palette.ink300, backgroundColor: c.surface }
            : { backgroundColor: "transparent" };
  const label = { done: tr("social.done"), rest: tr("social.restNothingScheduled"), open: tr("social.nothingLogged"), pending: tr("social.notDoneYetToday"), none: tr("social.outsideTheJourney") }[kind];
  return (
    <View style={styles.dayCol} accessible accessibilityLabel={tr("social.dateLabel", { date, label })}>
      <View style={[styles.dot, style]}>
        {kind === "done" && <Flame lit size={22} />}
        {kind === "rest" && <Moon size={15} color={palette.sea600} />}
      </View>
      <Text variant="micro" style={{ fontWeight: today ? "800" : "500", color: today ? c.text : c.textMuted }}>
        {today ? tr("common.today") : WEEKDAY[fromDateKey(date).getDay()]}
      </Text>
    </View>
  );
});

function Rule({ icon, text }: { icon: React.ReactNode; text: string }) {
  const { c } = useTheme();
  return (
    <View style={styles.rule}>
      <View style={[styles.ruleIcon, { backgroundColor: c.surfaceMuted }]}>{icon}</View>
      <Text variant="callout" color="textMuted" style={{ flex: 1 }}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: radii.card },
  flameBox: { width: 64, height: 64, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  label: { marginTop: 20, marginBottom: 8, fontWeight: "700" },
  week: { flexDirection: "row", justifyContent: "space-between" },
  dayCol: { alignItems: "center", gap: 5, width: 40 },
  dot: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  next: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 18, paddingHorizontal: 14, paddingVertical: 11, borderRadius: radii.md },
  rules: { marginTop: 18, gap: 10 },
  rule: { flexDirection: "row", alignItems: "center", gap: 10 },
  ruleIcon: { width: 32, height: 32, borderRadius: 11, alignItems: "center", justifyContent: "center" },
});
