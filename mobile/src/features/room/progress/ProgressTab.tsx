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
import { formatMinutes, formatNumber } from "@paipai/core/format";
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

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export const PROMPTS = ["今天最有感的一件事？", "今天卡住的地方是什麼？", "想謝謝誰？", "明天想先做哪一步？"];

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
  const shownJournal = seg === "room" ? journal.filter((j) => j.visibility === "room") : journal.filter((j) => j.userId === me && j.visibility === "private");
  const photos = useMemo(() => snapFeed(state, room.id).slice(0, 30), [state, room.id]);
  const [journalOpen, setJournalOpen] = useState<{ entry: JournalEntry | null } | null>(null);
  const [comments, setComments] = useState<CommentTarget | null>(null);
  const cell = Math.floor((width - 32 - 8 * 2) / 3);
  const profiles = useMemo(() => new Map(state.profiles.map((p) => [p.id, p])), [state.profiles]);
  const card = [styles.card, { backgroundColor: c.surface }, shadow("card", c.shadow)];

  return (
    <View style={{ paddingTop: 12 }}>
      {room.status !== "active" && (
        <PressableScale haptic="light" onPress={() => router.push({ pathname: "/room/[roomId]/summary", params: { roomId: room.id } } as Href)} style={[styles.card, { backgroundColor: palette.leaf50 }]} accessibilityLabel="看旅程成果">
          <Text variant="bodyStrong" style={{ color: palette.leaf600 }}>
            旅程完成 🎉 看成果 ›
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
              {last === today ? "今天" : "最後一天"}
            </Text>
          </View>
        </View>
        <View style={{ flex: 1, gap: 10 }}>
          <View>
            <Text variant="micro" color="textMuted">
              🔥 連續
            </Text>
            <CountUp value={streak} suffix=" 天" style={{ fontSize: 26, lineHeight: 32 }} />
          </View>
          <Text variant="caption" color="textMuted">
            最長 {longest} 天 · 一共 {activeDays} 天有紀錄
          </Text>
        </View>
      </View>

      <View style={card}>
        <Text variant="section">這週</Text>
        <View style={styles.weekRow}>
          {week.map((d) => {
            const s = d > today || d < room.startDate ? null : dayStatus(state, room.id, me, d);
            const kind = !s ? "none" : s.allDone ? "done" : s.doneCount > 0 || s.anyActivity ? "some" : s.resting ? "rest" : "open";
            return (
              <View key={d} style={styles.weekDay} accessibilityLabel={`星期${DAY_NAMES[fromDateKey(d).getDay()]}${kind === "done" ? "，完成" : kind === "some" ? "，有做" : kind === "rest" ? "，休息" : ""}`}>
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
          <Stat label="累積時間" value={minutes >= 60 ? Math.round((minutes / 60) * 10) / 10 : minutes} decimals={minutes >= 60 ? 1 : 0} suffix={minutes >= 60 ? " 小時" : " 分"} />
          <Stat label="這週做到" value={review?.myDoneDays ?? 0} suffix=" 天" />
          <Stat label="紀錄" value={myRecords.length} suffix=" 筆" />
        </View>
      </View>

      <View style={card}>
        <Text variant="section">最近 14 天</Text>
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
          <Text variant="section">第 {review.weekNo} 週 · 大家</Text>
          {review.sharedGain > 0 && (
            <Text variant="caption" color="textMuted" style={{ marginTop: 2 }}>
              這週一起前進了 {formatNumber(review.sharedGain)} {room.goalUnit === "分鐘" ? "分鐘" : room.goalUnit}
            </Text>
          )}
          <View style={{ marginTop: 10, gap: 10 }}>
            {review.team.map((t) => (
              <View key={t.member.userId} style={styles.teamRow}>
                <Avatar profile={t.member.profile} size={32} />
                <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
                  {t.member.userId === me ? "我" : t.member.profile.displayName}
                </Text>
                <Text variant="caption" color="textMuted">
                  {t.doneDays > 0 ? `做到 ${t.doneDays} 天` : t.activeDays > 0 ? `有紀錄 ${t.activeDays} 天` : "這週還在暖身"}
                  {t.minutes > 0 ? ` · ${formatMinutes(t.minutes)}` : ""}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {room.status === "active" && (
        <PressableScale haptic="light" scaleTo={0.98} onPress={() => setJournalOpen({ entry: null })} style={[styles.card, { backgroundColor: palette.sun100 }]} accessibilityLabel={`寫日誌：${promptFor(today)}`}>
          <Text variant="micro" style={{ color: palette.sun700 }}>
            今天的小問題
          </Text>
          <Text variant="headline" style={{ marginTop: 4 }}>
            {promptFor(today)}
          </Text>
          <Text variant="caption" color="textMuted" style={{ marginTop: 6 }}>
            點一下寫幾句 ✍️
          </Text>
        </PressableScale>
      )}

      <View style={{ paddingHorizontal: 16, marginTop: 18 }}>
        <SegmentedTabs
          tabs={[
            { key: "room", label: "房間共享" },
            { key: "mine", label: "我的私人" },
          ]}
          value={seg}
          onChange={setSeg}
          accent={accent}
        />
      </View>
      <View style={{ paddingHorizontal: 16, gap: 10, marginTop: 12 }}>
        {shownJournal.length === 0 && (
          <Text variant="callout" color="textMuted" align="center" style={{ paddingVertical: 16 }}>
            {seg === "room" ? "還沒有人分享心得" : "這裡的心得只有你看得到"}
          </Text>
        )}
        {shownJournal.slice(0, 20).map((j) => {
          const p = profiles.get(j.userId);
          return (
            <PressableScale
              key={j.id}
              haptic="light"
              scaleTo={0.99}
              disabled={j.userId !== me}
              onPress={() => setJournalOpen({ entry: j })}
              style={[styles.entry, { backgroundColor: c.surface }, shadow("press", c.shadow)]}
              accessibilityLabel={`${p?.displayName ?? "成員"} 的心得：${j.content}`}
            >
              <View style={styles.entryHead}>
                <Avatar profile={p} size={24} />
                <Text variant="caption" style={{ fontWeight: "700", flex: 1 }}>
                  {j.userId === me ? "我" : (p?.displayName ?? "成員")}
                </Text>
                <Text variant="micro" color="textFaint">
                  {postTime(j.createdAt)}
                </Text>
              </View>
              <Text variant="body" style={{ marginTop: 6 }} numberOfLines={6}>
                {j.content}
              </Text>
            </PressableScale>
          );
        })}
      </View>

      {photos.length > 0 && (
        <>
          <Text variant="section" style={{ paddingHorizontal: 20, marginTop: 22, marginBottom: 10 }}>
            照片牆
          </Text>
          <View style={styles.grid}>
            {photos.map((p: FeedPost) => (
              <PressableScale
                key={p.id}
                haptic="light"
                scaleTo={0.97}
                onPress={() => setComments({ kind: p.kind, id: p.id, roomId: p.roomId, userId: p.userId, photo: p.photo, caption: p.caption })}
                accessibilityLabel={`照片${p.caption ? `：${p.caption}` : ""}`}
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
