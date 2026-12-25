/**
 * 進度段（RN-UX §6.5）：
 * - 我的：今天完成環（SVG strokeDashoffset，進場 dur.slow）＋本週 7 天點點＋累積數字（CountUp）＋連續／最長連續
 * - 趨勢：最近 14 天長條（只畫有做的高度，0 就是空，不畫紅色）
 * - 這週回顧：團隊每人這週做到幾天（只列做到的，不排名誰沒做）
 * - 日誌：今天的提示卡（四問輪播一題）＋日誌列表（房間共享／我的私人）＋照片牆（3 欄）
 * 私人內容只在「我的私人」出現。
 */
import { memo, useEffect, useMemo, useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { addDays, diffDays, fromDateKey, todayKey } from "@paipai/core/dates";
import { formatMinutes, formatNumber, unitLabel } from "@paipai/core/format";
import { dayStatus, hiddenUsers, roomStreak, snapFeed, visibleJournal, weekOf, weekReview, type FeedPost } from "@paipai/core/selectors";
import type { DateKey, JournalEntry, PrototypeState, Room } from "@paipai/core/types";
import { selectState, useData } from "@/data/store";
import { CommentsSheet, type CommentTarget } from "@/features/social/CommentsSheet";
import { PhotoImage } from "@/features/social/PhotoImage";
import { postTime } from "@/features/social/time";
import { router, type Href } from "expo-router";
import { palette, radii, shadow, useTheme } from "@/theme";
import { dur, ease } from "@/theme/motion";
import { Avatar } from "@/ui/Avatar";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { CountUp } from "../motion";
import { SegmentedTabs } from "../SegmentedTabs";
import { DAY_NAMES } from "../tasks/schedule";
import { JournalSheet } from "./JournalSheet";
import { RecapEntry } from "@/features/recap/RecapEntry";
import { localized, tr, useT } from "@/i18n";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export const PROMPTS = localized(() => [tr("roomProgress.whatStoodOutToYou"), tr("roomProgress.whereDidYouGetStuck"), tr("roomProgress.whoDoYouWantTo"), tr("roomProgress.whatsTheFirstStepYou")]);

export function promptFor(date: DateKey): string {
  const n = Math.abs(diffDays("2026-01-01", date));
  return PROMPTS[n % PROMPTS.length];
}

function Ring({ ratio, color, size = 112, stroke = 12 }: { ratio: number; color: string; size?: number; stroke?: number }) {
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
    <Svg width={size} height={size}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.surfaceMuted} strokeWidth={stroke} fill="none" />
      <AnimatedCircle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={`${len} ${len}`}
        animatedProps={props}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </Svg>
  );
}

function Bar({ ratio, color, i, h }: { ratio: number; color: string; i: number; h: number }) {
  const reduce = useReducedMotion();
  const v = useSharedValue(reduce ? ratio : 0);
  useEffect(() => {
    v.value = reduce ? ratio : withDelay(i * 25, withTiming(ratio, { duration: dur.slow, easing: Easing.out(Easing.cubic) }));
  }, [ratio, reduce, v, i]);
  const style = useAnimatedStyle(() => ({ height: Math.max(0, v.value) * h }));
  return <Animated.View style={[{ width: "100%", borderRadius: 5, backgroundColor: color }, style]} />;
}

/** 最長連續（和 roomStreak 同一套：做了＋1，休息／沒排不斷） */
function longestStreak(s: PrototypeState, room: Room, me: string, today: DateKey): number {
  const last = room.endDate !== null && room.endDate < today ? room.endDate : today;
  let best = 0;
  let cur = 0;
  for (let d = room.startDate, i = 0; d <= last && i < 400; d = addDays(d, 1), i++) {
    const st = dayStatus(s, room.id, me, d);
    if (st.doneCount > 0 || (st.total === 0 && st.anyActivity)) cur++;
    else if (st.resting || st.total === 0 || d === today) continue;
    else cur = 0;
    best = Math.max(best, cur);
  }
  return best;
}

export const ProgressTab = memo(function ProgressTab({ room, accent }: { room: Room; accent: string }) {
  const { tr } = useT();
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const state = useData(selectState)!;
  const me = state.currentUserId;
  const today = todayKey();
  const last = room.endDate !== null && room.endDate < today ? room.endDate : today;
  const st = dayStatus(state, room.id, me, last);
  const streak = roomStreak(state, room.id, me);
  const longest = useMemo(() => longestStreak(state, room, me, today), [state, room, me, today]);
  const week = weekOf(last);
  const timeTasks = useMemo(() => new Set(state.tasks.filter((t) => t.roomId === room.id && t.trackingType === "time").map((t) => t.id)), [state.tasks, room.id]);
  const myRecords = useMemo(() => state.records.filter((r) => r.roomId === room.id && r.userId === me), [state.records, room.id, me]);
  const minutes = myRecords.filter((r) => timeTasks.has(r.taskId)).reduce((a, r) => a + r.value, 0);
  const activeDays = new Set(myRecords.map((r) => r.recordDate)).size;
  const review = weekReview(state, room.id, last);

  const bars = useMemo(() => {
    const out: { date: DateKey; ratio: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = addDays(last, -i);
      if (d < room.startDate) out.push({ date: d, ratio: 0 });
      else out.push({ date: d, ratio: Math.min(1, dayStatus(state, room.id, me, d).ratio) });
    }
    return out;
  }, [state, room.id, me, last, room.startDate]);

  const [seg, setSeg] = useState<"room" | "mine">("room");
  const hidden = hiddenUsers(state);
  const journal = visibleJournal(state, room.id).filter((j) => !hidden.has(j.userId));
  // 只列「寫了字」的心得：只有照片（內容是 📷）的已經在下面的照片牆，不在這裡重複出現一張相機圖示
  const written = journal.filter((j) => j.content.trim() && j.content !== "📷");
  const shownJournal = seg === "room" ? written.filter((j) => j.visibility === "room") : written.filter((j) => j.userId === me && j.visibility === "private");
  const photos = useMemo(() => snapFeed(state, room.id).slice(0, 30), [state, room.id]);
  const [journalOpen, setJournalOpen] = useState<{ entry: JournalEntry | null } | null>(null);
  const [comments, setComments] = useState<CommentTarget | null>(null);
  const cell = Math.floor((width - 32 - 8 * 2) / 3);
  const profiles = useMemo(() => new Map(state.profiles.map((p) => [p.id, p])), [state.profiles]);
  const card = [styles.card, { backgroundColor: c.surface }, shadow("card", c.shadow)];

  return (
    <View style={{ paddingTop: 12 }}>
      {room.status !== "active" && (
        <PressableScale haptic="light" onPress={() => router.push({ pathname: "/room/[roomId]/summary", params: { roomId: room.id } } as Href)} style={[styles.card, { backgroundColor: palette.leaf50 }]} accessibilityLabel={tr("roomProgress.seeWhatTheJourneyAchieved")} testID="progress-summary">
          <Text variant="bodyStrong" style={{ color: palette.leaf600 }}>
            {tr("roomProgress.journeyCompleteSeeTheResults")}
          </Text>
        </PressableScale>
      )}

      <View style={[card, styles.meRow]}>
        <View style={styles.ringBox}>
          <Ring ratio={st.ratio} color={st.allDone ? palette.leaf500 : accent} />
          <View style={styles.ringLabel} pointerEvents="none">
            <Text variant="headline" tabular>
              {st.total ? `${st.doneCount}/${st.total}` : st.anyActivity ? "✓" : "—"}
            </Text>
            <Text variant="micro" color="textMuted">
              {last === today ? tr("common.today") : tr("roomProgress.lastDay")}
            </Text>
          </View>
        </View>
        <View style={{ flex: 1, gap: 10 }}>
          <View>
            <Text variant="micro" color="textMuted">
              {tr("roomProgress.streak")}
            </Text>
            <CountUp value={streak} suffix={tr("roomProgress.days")} style={{ fontSize: 26, lineHeight: 32 }} />
          </View>
          <Text variant="caption" color="textMuted">
            {tr("roomProgress.longestDaysDaysLoggedIn", { longest, activeDays })}</Text>
        </View>
      </View>

      {/* 本週回顧／我的旅程回顧（M4） */}
      <RecapEntry style={{ marginHorizontal: 16, marginBottom: 14 }} journeyRoomId={room.status !== "active" || (room.endDate !== null && room.endDate < today) ? room.id : undefined} />

      <View style={card}>
        <Text variant="section">{tr("roomProgress.thisWeek")}</Text>
        <View style={styles.weekRow}>
          {week.map((d) => {
            const s = d > today || d < room.startDate ? null : dayStatus(state, room.id, me, d);
            const kind = !s ? "none" : s.allDone ? "done" : s.doneCount > 0 || s.anyActivity ? "some" : s.resting ? "rest" : "open";
            return (
              <View key={d} style={styles.weekDay} accessibilityLabel={tr("roomProgress.weekdayStatus", { v: DAY_NAMES[fromDateKey(d).getDay()], v2: kind === "done" ? tr("roomProgress.done") : kind === "some" ? tr("roomProgress.didSome") : kind === "rest" ? tr("roomProgress.resting") : "" })}>
                <Text variant="micro" color={d === today ? "text" : "textMuted"}>
                  {DAY_NAMES[fromDateKey(d).getDay()]}
                </Text>
                <View
                  style={[
                    styles.weekDot,
                    kind === "done" && { backgroundColor: palette.sun400, borderColor: palette.sun400 },
                    kind === "some" && { backgroundColor: palette.sun100, borderColor: palette.sun400 },
                    kind === "rest" && { backgroundColor: palette.sea100, borderColor: palette.sea100 },
                    (kind === "open" || kind === "none") && { borderColor: c.line },
                  ]}
                >
                  {kind === "rest" && <Text style={{ fontSize: 10 }}>🌙</Text>}
                </View>
              </View>
            );
          })}
        </View>
        <View style={styles.stats}>
          <Stat label={tr("roomProgress.totalTime")} value={minutes >= 60 ? Math.round((minutes / 60) * 10) / 10 : minutes} decimals={minutes >= 60 ? 1 : 0} suffix={minutes >= 60 ? tr("roomProgress.hr") : tr("roomProgress.min")} />
          <Stat label={tr("roomProgress.doneThisWeek")} value={review?.myDoneDays ?? 0} suffix={tr("roomProgress.days")} />
          <Stat label={tr("roomProgress.records")} value={myRecords.length} suffix={tr("roomProgress.recordsUnit")} />
        </View>
      </View>

      <View style={card}>
        <Text variant="section">{tr("roomProgress.last14Days")}</Text>
        <View style={styles.bars}>
          {bars.map((b, i) => (
            <View key={b.date} style={styles.barCol}>
              <View style={styles.barTrack}>
                <Bar ratio={b.ratio} color={b.ratio >= 1 ? accent : `${accent}99`} i={i} h={84} />
              </View>
              <Text variant="micro" color={b.date === today ? "text" : "textFaint"} style={{ fontSize: 9, fontWeight: "600" }}>
                {fromDateKey(b.date).getDate()}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {review && review.team.length > 1 && (
        <View style={card}>
          <Text variant="section">{tr("roomProgress.weekEveryone", { weekNo: review.weekNo })}</Text>
          {review.sharedGain > 0 && (
            <Text variant="caption" color="textMuted" style={{ marginTop: 2 }}>
              {tr("roomProgress.togetherWeMovedThisWeek", { number: formatNumber(review.sharedGain), v: unitLabel(room.goalUnit, review.sharedGain) })}
            </Text>
          )}
          <View style={{ marginTop: 10, gap: 10 }}>
            {review.team.map((t) => (
              <View key={t.member.userId} style={styles.teamRow}>
                <Avatar profile={t.member.profile} size={32} />
                <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
                  {t.member.userId === me ? tr("common.me") : t.member.profile.displayName}
                </Text>
                <Text variant="caption" color="textMuted">
                  {t.doneDays > 0 ? tr("roomProgress.doneOnDays", { doneDays: t.doneDays }) : t.activeDays > 0 ? tr("roomProgress.loggedOnDays", { activeDays: t.activeDays }) : tr("roomProgress.stillWarmingUpThisWeek")}
                  {t.minutes > 0 ? ` · ${formatMinutes(t.minutes)}` : ""}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {room.status === "active" && (
        <PressableScale haptic="light" scaleTo={0.98} onPress={() => setJournalOpen({ entry: null })} style={[styles.card, { backgroundColor: palette.sun100 }]} accessibilityLabel={tr("roomProgress.writeAJournalEntry", { promptFor: promptFor(today) })}>
          <Text variant="micro" style={{ color: palette.sun700 }}>
            {tr("roomProgress.todaysLittleQuestion")}
          </Text>
          <Text variant="headline" style={{ marginTop: 4 }}>
            {promptFor(today)}
          </Text>
          <Text variant="caption" color="textMuted" style={{ marginTop: 6 }}>
            {tr("roomProgress.tapToWriteAFew")}
          </Text>
        </PressableScale>
      )}

      <View style={{ paddingHorizontal: 16, marginTop: 18 }}>
        <SegmentedTabs
          tabs={[
            { key: "room", label: tr("roomProgress.sharedInRoom") },
            { key: "mine", label: tr("roomProgress.justMine") },
          ]}
          value={seg}
          onChange={setSeg}
          accent={accent}
        />
      </View>
      <View style={{ paddingHorizontal: 16, gap: 10, marginTop: 12 }}>
        {shownJournal.length === 0 && (
          <Text variant="callout" color="textMuted" align="center" style={{ paddingVertical: 16 }}>
            {seg === "room" ? tr("roomProgress.noOneHasSharedA") : tr("roomProgress.onlyYouCanSeeThe")}
          </Text>
        )}
        {shownJournal.slice(0, 20).map((j) => {
          const p = profiles.get(j.userId);
          return (
            <PressableScale
              key={j.id}
              haptic="light"
              scaleTo={0.99}
              // 自己的：點了編輯；別人的：有照片就打開留言，沒照片就只是看（不再變灰，看起來像不能用）
              onPress={() =>
                j.userId === me
                  ? setJournalOpen({ entry: j })
                  : j.photo
                    ? setComments({ kind: "journal", id: j.id, roomId: j.roomId, userId: j.userId, photo: j.photo, caption: j.content })
                    : undefined
              }
              style={[styles.entry, { backgroundColor: c.surface }, shadow("press", c.shadow)]}
              accessibilityLabel={tr("roomProgress.sReflection", { v: p?.displayName ?? tr("common.members"), content: j.content })}
            >
              <View style={styles.entryHead}>
                <Avatar profile={p} size={24} />
                <Text variant="caption" style={{ fontWeight: "700", flex: 1 }}>
                  {j.userId === me ? tr("common.me") : (p?.displayName ?? tr("common.members"))}
                </Text>
                <Text variant="micro" color="textFaint">
                  {postTime(j.createdAt)}
                </Text>
              </View>
              <View style={{ flexDirection: "row", gap: 10, marginTop: 6 }}>
                <Text variant="body" style={{ flex: 1 }} numberOfLines={6}>
                  {j.content}
                </Text>
                {!!j.photo && <PhotoImage photoRef={j.photo} recyclingKey={j.id} tone={p?.avatarTone} style={styles.entryThumb} />}
              </View>
            </PressableScale>
          );
        })}
      </View>

      {photos.length > 0 && (
        <>
          <Text variant="section" style={{ paddingHorizontal: 20, marginTop: 22, marginBottom: 10 }}>
            {tr("roomProgress.photoWall")}
          </Text>
          <View style={styles.grid}>
            {photos.map((p: FeedPost) => (
              <PressableScale
                key={p.id}
                haptic="light"
                scaleTo={0.97}
                onPress={() => setComments({ kind: p.kind, id: p.id, roomId: p.roomId, userId: p.userId, photo: p.photo, caption: p.caption })}
                accessibilityLabel={tr("roomProgress.photo", { v: p.caption ? tr("roomProgress.captionSuffix", { caption: p.caption }) : "" })}
              >
                <PhotoImage photoRef={p.photo} recyclingKey={p.id} tone={profiles.get(p.userId)?.avatarTone} style={{ width: cell, height: cell, borderRadius: 10 }} />
              </PressableScale>
            ))}
          </View>
        </>
      )}

      <JournalSheet target={journalOpen} onClose={() => setJournalOpen(null)} room={room} prompt={promptFor(today)} accent={accent} />
      <CommentsSheet target={comments} onClose={() => setComments(null)} />
    </View>
  );
});

function Stat({ label, value, suffix, decimals = 0 }: { label: string; value: number; suffix: string; decimals?: number }) {
  return (
    <View style={{ flex: 1 }}>
      <Text variant="micro" color="textMuted">
        {label}
      </Text>
      <CountUp value={value} decimals={decimals} suffix={suffix} style={{ fontSize: 20, lineHeight: 26, fontWeight: "800" }} />
    </View>
  );
}

const styles = StyleSheet.create({
  entryThumb: { width: 56, height: 56, borderRadius: 8 },
  card: { marginHorizontal: 16, marginBottom: 14, borderRadius: radii.card, padding: 18 },
  meRow: { flexDirection: "row", alignItems: "center", gap: 18 },
  ringBox: { width: 112, height: 112 },
  ringLabel: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  weekRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 12 },
  weekDay: { alignItems: "center", gap: 6 },
  weekDot: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  stats: { flexDirection: "row", marginTop: 16, gap: 8 },
  bars: { flexDirection: "row", alignItems: "flex-end", gap: 4, marginTop: 12 },
  barCol: { flex: 1, alignItems: "center", gap: 4 },
  barTrack: { height: 84, width: "100%", justifyContent: "flex-end" },
  teamRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  entry: { borderRadius: radii.lg, padding: 14 },
  entryHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 16 },
});
