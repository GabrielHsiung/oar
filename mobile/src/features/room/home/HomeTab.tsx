/**
 * 房間首頁段（RN-UX §6.2）上→下：今天團隊、照片（橫捲不自動播）、共同進度、初衷、回顧／小測驗（原生 /room/[id]/quiz/…）、動態。
 * 每個區塊沒有內容時就不出現（照片沒有→一張「拍第一張」細卡）。
 */
import { toTargets } from "@/features/social/siblings";
import { type ReactNode, memo, useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { router, type Href } from "expo-router";
import Animated, { FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { ChevronRight, Quote } from "lucide-react-native";
import { todayKey } from "@paipai/core/dates";
import { formatNumber, MINUTES_UNIT, unitLabel } from "@paipai/core/format";
import {
  dayStatus,
  getTask,
  hiddenUsers,
  isAdmin,
  memberGoalRatio,
  quizScore,
  reactionsFor,
  roomActivities,
  roomProgress,
  journeyWeek,
  roomQuizzes,
  snapFeed,
  teamToday,
  type FeedPost,
  type TeamMemberToday,
} from "@paipai/core/selectors";
import type { ActivityLog, Profile, ReactionType, Room } from "@paipai/core/types";
import { selectState, useActions, useData } from "@/data/store";
import { CommentsSheet, type CommentTarget } from "@/features/social/CommentsSheet";
import { usePendingHidden } from "@/features/social/pendingDelete";
import { PokeSheet, type PokePerson } from "@/features/social/PokeSheet";
import { postTime } from "@/features/social/time";
import { haptics } from "@/lib/haptics";
import { palette, radii, shadow, useTheme } from "@/theme";
import { dur, spring } from "@/theme/motion";
import { Avatar } from "@/ui/Avatar";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { isDefaultMotivation } from "../create/draft";
import { ACTIVITY_EMOJI, activityText, CHEERS, SYSTEM_ACTIVITIES } from "../labels";
import { CountUp, useFirstAppear } from "../motion";
import { PhotoStrip } from "./PhotoStrip";
import { Voyage } from "./Voyage";
import { usePlan } from "@/features/settings/hooks";
import { PlusLockedSheet } from "../PlusSheets";
import { teamLine, TeamRow } from "./TeamRow";
import { tr, useT } from "@/i18n";

export const HomeTab = memo(function HomeTab({ room, accent, onGoTasks, onSnap, tasks }: { room: Room; accent: string; onGoTasks: () => void; onSnap: () => void; /** 今天的任務（原本的「任務」分頁，併進首頁） */ tasks?: ReactNode }) {
  const { tr } = useT();
  const { c } = useTheme();
  const state = useData(selectState)!;
  const pendingHidden = usePendingHidden();
  const me = state.currentUserId;
  const team = teamToday(state, room.id);
  const profiles = useMemo(() => new Map<string, Profile>(state.profiles.map((p) => [p.id, p])), [state.profiles]);
  const feed = useMemo(() => snapFeed(state, room.id).filter((p) => !pendingHidden.has(p.id)), [state, room.id, pendingHidden]);
  const first = useFirstAppear();

  const [poke, setPoke] = useState<PokePerson | null>(null);
  const [comments, setComments] = useState<CommentTarget | null>(null);


  const openPerson = (t: TeamMemberToday) => {
    const today = todayKey();
    setPoke({
      userId: t.member.userId,
      roomIds: [room.id],
      session: t.session ?? null,
      profile: t.member.profile,
      sessionTask: t.session ? getTask(state, t.session.taskId) : undefined,
      todayCount: feed.filter((p) => p.userId === t.member.userId && p.date === today).length,
    });
  };

  const openPost = (post: FeedPost) =>
    setComments({ kind: post.kind, id: post.id, roomId: post.roomId, userId: post.userId, photo: post.photo, caption: post.caption, large: true, siblings: toTargets(feed) });

  const quizzes = roomQuizzes(state, room.id).filter((q) => !q.closesOn || q.closesOn >= todayKey());
  const openQuiz = quizzes.find((q) => !quizScore(state, q.id).submitted) ?? null;
  const admin = isAdmin(state, room.id);
  const defaultMotivation = isDefaultMotivation(room.motivation);
  const missionText = defaultMotivation && admin ? "" : (defaultMotivation ? room.mission : room.motivation || room.mission).trim();
  const enter = (i: number) => (first.current ? FadeInDown.delay(i * 30).duration(dur.base) : undefined);

  return (
    <View style={styles.wrap}>
      <Animated.View entering={enter(0)}>
        <Text variant="callout" style={[styles.h, { fontWeight: "800" }]}>
          {teamLine(team)}
        </Text>
        <TeamRow team={team} me={me} onPerson={openPerson} onMe={onSnap} />
      </Animated.View>

      {tasks && (
        <Animated.View entering={enter(1)} style={{ marginTop: 18 }}>
          {tasks}
        </Animated.View>
      )}

      <Animated.View entering={enter(1)} style={{ marginTop: 22 }}>
        <Text variant="section" style={styles.h}>
          {tr("common.photos")}
        </Text>
        {feed.length > 0 ? (
          <PhotoStrip
            posts={feed.slice(0, 20)}
            profiles={profiles}
            total={feed.length}
            onOpen={openPost}
            onAll={() => router.dismissTo({ pathname: "/feed", params: { room: room.id } } as Href)}
          />
        ) : (
          <PressableScale haptic="light" onPress={onSnap} scaleTo={0.98} style={[styles.card, styles.rowCard, { backgroundColor: c.surface }, shadow("card", c.shadow)]} accessibilityLabel={tr("roomHome.takeTheFirstPhoto")}>
            <Mascot mood="clap" size={52} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">{tr("roomHome.nobodysSharedYetTakeThe")}</Text>
              <Text variant="caption" color="textMuted">
                {tr("roomHome.snapWhenYouSetOff")}
              </Text>
            </View>
            <ChevronRight size={20} color={c.textFaint} />
          </PressableScale>
        )}
      </Animated.View>

      <Animated.View entering={enter(2)}>
        <SharedProgress room={room} accent={accent} />
      </Animated.View>

      {(missionText || admin) && (
        <Animated.View entering={enter(3)}>
          <PressableScale
            haptic="light"
            scaleTo={0.98}
            onPress={() => router.push({ pathname: "/room/[roomId]/mission", params: { roomId: room.id } } as Href)}
            style={[styles.card, { backgroundColor: c.surface }, shadow("card", c.shadow)]}
            accessibilityLabel={missionText ? tr("roomHome.whyWeStarted", { missionText }) : tr("roomHome.writeDownWhyYouStarted")}
          >
            {missionText ? (
              <>
                <Quote size={22} color={accent} fill={accent} style={{ opacity: 0.3 }} />
                <Text variant="callout" numberOfLines={2} style={{ marginTop: 4, fontSize: 16, lineHeight: 24 }}>
                  {missionText}
                </Text>
                <Text variant="caption" style={{ color: accent, fontWeight: "700", marginTop: 8 }}>
                  {tr("roomHome.whyWeStarted2")}
                </Text>
              </>
            ) : (
              <View style={styles.rowCardInner}>
                <Text style={{ fontSize: 26 }}>🧭</Text>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong">{tr("roomHome.writeDownWhyYouStarted2")}</Text>
                  <Text variant="caption" color="textMuted">
                    {tr("roomHome.whenThingsGetTiringEveryone")}
                  </Text>
                </View>
              </View>
            )}
          </PressableScale>
        </Animated.View>
      )}

      <QuizCard room={room} openQuizId={openQuiz?.id ?? null} admin={admin} />

      <Activities room={room} profiles={profiles} />

      <PokeSheet person={poke} onClose={() => setPoke(null)} />
<CommentsSheet target={comments} onClose={() => setComments(null)} />
    </View>
  );
});

/* ───────── 回顧／小測驗 ───────── */

const openQuizRoute = (roomId: string, quizId: string) => router.push({ pathname: "/room/[roomId]/quiz/[quizId]", params: { roomId, quizId } } as Href);

/**
 * 有開放、我還沒作答的 → 黃色大卡「房主出了一份小回顧」；都交了 → 最新一份「看看大家怎麼答」細卡；
 * 房主另外有「＋ 出一份小回顧」。都沒有就不出現。
 */
const QuizCard = memo(function QuizCard({ room, openQuizId, admin }: { room: Room; openQuizId: string | null; admin: boolean }) {
  const { isPlus } = usePlan();
  const [quizLock, setQuizLock] = useState(false);
  const { tr } = useT();
  const { c } = useTheme();
  const state = useData(selectState)!;
  const quizzes = roomQuizzes(state, room.id);
  const open = openQuizId ? quizzes.find((q) => q.id === openQuizId) : null;
  const latest = !open ? quizzes[0] : null;
  if (!open && !latest && !(admin && room.status === "active")) return null;
  const score = latest ? quizScore(state, latest.id) : null;
  return (
    <View style={{ gap: 10, marginTop: 18 }}>
      {open && (
        <PressableScale haptic="light" scaleTo={0.98} onPress={() => openQuizRoute(room.id, open.id)} style={[styles.card, styles.rowCard, { backgroundColor: palette.sun100 }]} accessibilityLabel={tr("roomHome.recap", { title: open.title })}>
          <Text style={{ fontSize: 26 }}>📝</Text>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {open.title}
            </Text>
            <Text variant="caption" color="textMuted">
              {open.createdBy === state.currentUserId ? tr("roomHome.youMadeThisRecapAnd") : tr("roomHome.theOwnerMadeARecap")}
            </Text>
          </View>
          <ChevronRight size={20} color={c.textMuted} />
        </PressableScale>
      )}
      {latest && (
        <PressableScale haptic="light" scaleTo={0.98} onPress={() => openQuizRoute(room.id, latest.id)} style={[styles.card, styles.rowCard, { backgroundColor: c.surface }, shadow("card", c.shadow)]} accessibilityLabel={tr("roomHome.seeHowEveryoneAnswered", { title: latest.title })}>
          <Text style={{ fontSize: 24 }}>💬</Text>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {latest.title}
            </Text>
            <Text variant="caption" color="textMuted">
              {score?.submitted ? (score.choiceTotal ? tr("roomHome.correctSeeHowEveryoneAnswered", { correct: score.correct, choiceTotal: score.choiceTotal }) : tr("roomHome.seeHowEveryoneAnswered2")) : tr("roomHome.seeHowEveryoneAnswered2")}
            </Text>
          </View>
          <ChevronRight size={20} color={c.textFaint} />
        </PressableScale>
      )}
      <PlusLockedSheet open={quizLock} onClose={() => setQuizLock(false)} title={tr("roomHome.plusQuizTitle")} line={tr("roomHome.plusQuizLine")} />
      {admin && room.status === "active" && (
        <PressableScale
          haptic="light"
          scaleTo={0.98}
          onPress={() => (isPlus ? router.push({ pathname: "/room/[roomId]/quiz/new", params: { roomId: room.id } } as Href) : setQuizLock(true))}
          style={[styles.card, styles.rowCard, styles.dashed, { borderColor: c.line }]}
          accessibilityLabel={tr("roomHome.makeAQuickRecap")}
        >
          <Text style={{ fontSize: 22 }}>✍️</Text>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong" style={{ fontSize: 15 }}>
              {tr("roomHome.makeAQuickRecap2")}
            </Text>
            <Text variant="caption" color="textMuted">
              {tr("roomHome.multipleChoiceOrReflectionA")}
            </Text>
          </View>
        </PressableScale>
      )}
    </View>
  );
});

/* ───────── 共同進度 ───────── */

function minutesWord(v: number, big: boolean) {
  // i18n-exempt: unit keys of core unitLabel
  return big ? { n: Math.round((v / 60) * 10) / 10, unit: unitLabel("小時"), decimals: 1 } : { n: v, unit: unitLabel(MINUTES_UNIT), decimals: 0 };
}

function ProgressBar({ ratio, color }: { ratio: number; color: string }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const w = useSharedValue(0);
  useEffect(() => {
    w.value = reduce ? ratio : withSpring(ratio, spring.gentle);
  }, [ratio, reduce, w]);
  const style = useAnimatedStyle(() => ({ width: `${Math.max(0.02, Math.min(1, w.value)) * 100}%` }));
  return (
    <View style={[styles.bar, { backgroundColor: c.surfaceMuted }]}>
      <Animated.View style={[styles.barFill, { backgroundColor: color }, style]} />
    </View>
  );
}

const SharedProgress = memo(function SharedProgress({ room, accent }: { room: Room; accent: string }) {
  const { tr } = useT();
  const { c } = useTheme();
  const state = useData(selectState)!;
  const p = roomProgress(state, room.id);
  const today = todayKey();
  const card = [styles.card, { backgroundColor: c.surface }, shadow("card", c.shadow)];

  if (!p.enabled || room.goalMode === "individual") {
    const mine = room.goalMode === "individual" ? memberGoalRatio(state, room.id, state.currentUserId) : null;
    const st = dayStatus(state, room.id, state.currentUserId, today);
    return (
      <View style={card}>
        {p.enabled && (
          <View style={styles.voyage}>
            <Voyage position={p.boatPosition} arrived={p.finished} week={journeyWeek(room)} />
          </View>
        )}
        <Text variant="section">{mine !== null ? tr("roomHome.myProgress") : tr("roomHome.meToday")}</Text>
        <View style={styles.bigRow}>
          <CountUp value={mine !== null ? Math.round(mine * 100) : st.doneCount} suffix={mine !== null ? "%" : ""} style={{ color: accent }} />
          <Text variant="callout" color="textMuted">
            {mine !== null ? tr("roomHome.completionOfEveryonesOwnGoals") : st.total ? tr("roomHome.toDoToday", { total: st.total }) : tr("roomHome.nothingScheduledToday")}
          </Text>
        </View>
        <ProgressBar ratio={mine ?? (st.total ? st.doneCount / st.total : 0)} color={accent} />
      </View>
    );
  }

  const time = p.unit === MINUTES_UNIT;
  const big = time && p.target >= 120;
  const done = time ? minutesWord(p.completed, big) : { n: p.completed, unit: unitLabel(p.unit, p.completed), decimals: 0 };
  const target = time ? minutesWord(p.target, big) : { n: p.target, unit: unitLabel(p.unit, p.target), decimals: 0 };
  return (
    <View style={card}>
      <View style={styles.voyage}>
        <Voyage position={p.boatPosition} arrived={p.finished} week={journeyWeek(room)} />
      </View>
      <View style={styles.titleRow}>
        <Text variant="section">{tr("roomHome.sharedProgress")}</Text>
        {p.finished && (
          <Text variant="caption" style={{ color: palette.leaf600, fontWeight: "800" }}>
            {tr("roomHome.goalReached")}
          </Text>
        )}
      </View>
      <View style={styles.bigRow}>
        <CountUp value={done.n} decimals={done.decimals} style={{ color: accent }} />
        <Text variant="callout" color="textMuted">
          / {formatNumber(target.n)} {target.unit}
        </Text>
      </View>
      <ProgressBar ratio={p.ratio} color={p.finished ? palette.leaf500 : accent} />
      <Text variant="caption" color="textMuted" style={{ marginTop: 8 }}>
        {tr("roomHome.together", { v: time ? tr("roomHome.weveLogged") : tr("roomHome.weveDone"), number: formatNumber(done.n), unit: done.unit, v2: p.remaining > 0 ? tr("roomHome.toGo", { number: formatNumber(time ? minutesWord(p.remaining, big).n : p.remaining), unit: target.unit }) : "" })}
      </Text>
    </View>
  );
});

/* ───────── 動態 ───────── */

const Activities = memo(function Activities({ room, profiles }: { room: Room; profiles: Map<string, Profile> }) {
  const { tr } = useT();
  const { c } = useTheme();
  const state = useData(selectState)!;
  const actions = useActions();
  const toast = useToast();
  const hidden = hiddenUsers(state);
  const all = roomActivities(state, room.id, 30).filter((a) => !hidden.has(a.userId));
  // 首頁只放最新 5 則，其他點「看全部」再展開（不然活躍的房間整頁會拉得很長）
  const [expanded, setExpanded] = useState(false);
  const list = expanded ? all : all.slice(0, 5);
  if (!all.length) return null;
  const me = state.currentUserId;

  const cheer = (a: ActivityLog, type: ReactionType) => {
    const r = actions.sendReaction({ roomId: room.id, targetUserId: a.userId, activityId: a.id, type });
    if (!r.ok) {
      haptics.warning();
      toast(r.error);
      return;
    }
    haptics.light();
  };

  return (
    <View style={{ marginTop: 22 }}>
      <Text variant="section" style={styles.h}>
        {tr("roomHome.activity")}
      </Text>
      <View style={[styles.card, { backgroundColor: c.surface, paddingVertical: 6, marginTop: 0 }, shadow("card", c.shadow)]}>
        {list.map((a, i) => {
          const p = profiles.get(a.userId);
          const name = a.userId === me ? tr("common.me") : (p?.displayName ?? tr("common.members"));
          const reactions = reactionsFor(state, a.id);
          const canCheer = a.userId !== me && !SYSTEM_ACTIVITIES.includes(a.activityType) && room.status === "active";
          const mine = new Set(reactions.filter((r) => r.senderId === me).map((r) => r.reactionType));
          return (
            <View key={a.id} style={[styles.act, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }]}>
              <Avatar profile={p} size={30} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="callout" numberOfLines={2}>
                  <Text variant="callout" style={{ fontWeight: "800" }}>
                    {name}
                  </Text>{" "}
                  {activityText(a)} {ACTIVITY_EMOJI[a.activityType]}
                </Text>
                <View style={styles.actMeta}>
                  <Text variant="micro" color="textFaint" style={{ fontWeight: "500" }}>
                    {postTime(a.createdAt)}
                  </Text>
                  {CHEERS.map((ch) => {
                    const n = reactions.filter((r) => r.reactionType === ch.type).length;
                    if (!n && !canCheer) return null;
                    if (!canCheer)
                      return (
                        <Text key={ch.type} variant="micro" color="textMuted">
                          {ch.emoji} {n}
                        </Text>
                      );
                    const on = mine.has(ch.type);
                    return (
                      <PressableScale
                        key={ch.type}
                        haptic={false}
                        onPress={() => cheer(a, ch.type)}
                        hitSlop={6}
                        accessibilityLabel={`${ch.label}${n ? tr("roomHome.commaCount", { n }) : ""}`}
                        style={[styles.cheer, { backgroundColor: on ? c.primarySoft : c.surfaceMuted }]}
                      >
                        <Text variant="micro" style={{ fontWeight: "600" }}>
                          {ch.emoji}
                          {n ? ` ${n}` : ""}
                        </Text>
                      </PressableScale>
                    );
                  })}
                </View>
              </View>
            </View>
          );
        })}
        {all.length > 5 && (
          <PressableScale haptic="select" onPress={() => setExpanded((v) => !v)} style={[styles.moreActs, { borderTopColor: c.line }]} testID="room-activity-more" accessibilityRole="button">
            <Text variant="callout" style={{ color: c.primary, fontWeight: "700" }}>
              {expanded ? tr("roomHome.showLess") : tr("roomHome.seeAllActivity", { n: all.length })}
            </Text>
          </PressableScale>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  moreActs: { alignItems: "center", paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  voyage: { marginBottom: 14 },
  wrap: { paddingTop: 12 },
  h: { paddingHorizontal: 20, marginBottom: 10 },
  card: { marginHorizontal: 16, marginTop: 18, borderRadius: radii.card, padding: 18 },
  rowCard: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 0 },
  dashed: { borderWidth: 1.5, borderStyle: "dashed", paddingVertical: 14 },
  rowCardInner: { flexDirection: "row", alignItems: "center", gap: 12 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  bigRow: { flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 6 },
  bar: { height: 12, borderRadius: 6, overflow: "hidden", marginTop: 10 },
  barFill: { height: "100%", borderRadius: 6 },
  act: { flexDirection: "row", gap: 12, paddingVertical: 10 },
  actMeta: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4, flexWrap: "wrap" },
  cheer: { paddingHorizontal: 8, height: 24, borderRadius: radii.pill, justifyContent: "center" },
});
