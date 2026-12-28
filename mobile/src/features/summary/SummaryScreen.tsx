/**
 * 旅程成果 `/room/[roomId]/summary`（原生 push；網頁 /r/[roomId]/summary 的原生版）：不是「任務完成」，是一起回顧。
 *
 * 上→下：封面（往下拉放大）＋獎盃海豹＋房名＋期間（進行中顯示「預覽中」）→ 數字（CountUp）＋共同進度條 →
 * 精彩瞬間（照片拼貼：拍立得散落、微歪，點開看留言）→ 出發的時候（使命、初衷、希望留下的成果）→
 * 夥伴（每人：有紀錄的日子環、貢獻量、照片數；照加入順序、不排名）→ 里程碑 → 心得（橫滑卡片）→ 重要時刻 →
 * 最後感想（M4：寫感想／看我的旅程回顧、大家的最後感想）在共同進度下面。
 * 結語 → 成果卡（畫面上的就是分享出去的圖；view-shot 擷取＋系統分享）＋「建立下一段旅程」。
 * 第一次出現依序浮現；骨架形狀和真的一樣；房間不見了 → 海豹＋回到旅程。
 */
import { toTargets } from "@/features/social/siblings";
import { memo, useMemo, useRef, useState, type ComponentRef } from "react";
import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { router, type Href } from "expo-router";
import Animated, { Extrapolation, FadeInDown, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Plus } from "lucide-react-native";
import { formatDateShort, toDateKey } from "@paipai/core/dates";
import { formatNumber, formatPercent, MINUTES_UNIT, unitLabel } from "@paipai/core/format";
import { selectState, useData } from "@/data/store";
import { Bar, Ring } from "@/features/quiz/parts";
import { CoverArt } from "@/features/room/CoverArt";
import { toLines } from "@/features/room/labels";
import { CountUp, useFirstAppear } from "@/features/room/motion";
import { seeded } from "@/features/rooms/RoomPolaroid";
import { CommentsSheet, type CommentTarget } from "@/features/social/CommentsSheet";
import { PhotoImage } from "@/features/social/PhotoImage";
import { palette, radii, shadow, space, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { Avatar } from "@/ui/Avatar";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { PageHeader } from "@/ui/PageHeader";
import { PressableScale } from "@/ui/PressableScale";
import { Screen } from "@/ui/Screen";
import { Skeleton } from "@/ui/Skeleton";
import { Text } from "@/ui/Text";
import { journeySummary, pickJournal, totalActiveDays, dateRangeText, type JourneySummary } from "./compute";
import { CardStage, ShareCard, ShareCardButton } from "./ShareCard";
import { SummaryReflections } from "@/features/review/SummaryReflections";
import { useLocale, useT } from "@/i18n";

const BANNER = 220;

export function SummaryScreen({ roomId }: { roomId: string }) {
  const { tr, locale } = useT();
  const state = useData(selectState);
  const summary = useMemo(() => (state ? journeySummary(state, roomId) : undefined), [state, roomId, locale]);
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });
  return (
    <Screen edges={[]}>
      {!state ? <SummarySkeleton /> : !summary ? <Missing /> : <Body summary={summary} y={y} onScroll={onScroll} />}
      <PageHeader title={tr("summary.journeyResults")} y={y} fallback={`/room/${roomId}`} threshold={BANNER - 40} tone="onImage" />
    </Screen>
  );
}

function SummarySkeleton() {
  const { tr } = useT();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top }} accessibilityLabel={tr("common.loading")}>
      <Skeleton width="100%" height={BANNER} radius={0} />
      <View style={{ padding: space.md, gap: 12, alignItems: "center" }}>
        <Skeleton width={84} height={84} radius={42} style={{ marginTop: -50 }} />
        <Skeleton width="55%" height={26} />
        <Skeleton width="40%" height={14} />
        <View style={{ flexDirection: "row", gap: 10, alignSelf: "stretch", marginTop: 10 }}>
          <Skeleton width="48%" height={84} radius={radii.card} />
          <Skeleton width="48%" height={84} radius={radii.card} />
        </View>
        <Skeleton width="100%" height={180} radius={radii.card} />
      </View>
    </View>
  );
}

function Missing() {
  const { tr } = useT();
  return (
    <View style={styles.missing}>
      <Mascot mood="sleepy" size={112} />
      <Text variant="headline" style={{ marginTop: 14 }}>
        {tr("summary.couldntFindThisJourney")}
      </Text>
      <Button title={tr("summary.backToJourney")} variant="secondary" onPress={() => router.replace("/rooms" as Href)} style={{ marginTop: 20, alignSelf: "stretch" }} />
    </View>
  );
}

function Body({ summary, y, onScroll }: { summary: JourneySummary; y: SharedValue<number>; onScroll: ReturnType<typeof useAnimatedScrollHandler> }) {
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const state = useData(selectState)!;
  const first = useFirstAppear(1200);
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const [comments, setComments] = useState<CommentTarget | null>(null);
  const { room, members, completedMilestones, journalCount, sharedJournal, highlights, elapsedDays, progress, photos } = summary;
  const ended = room.status === "ended";
  const me = state.currentUserId;
  const profiles = useMemo(() => new Map(state.profiles.map((p) => [p.id, p])), [state.profiles]);
  const enter = (i: number) => (first.current ? FadeInDown.delay(80 + i * 50).duration(dur.base) : undefined);

  // 封面：往下拉放大、往上推視差 0.5
  const banner = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(y.value, [-200, 0, BANNER], [-100, 0, BANNER * 0.5], Extrapolation.CLAMP) },
      { scale: interpolate(y.value, [-200, 0], [1.9, 1], Extrapolation.CLAMP) },
    ],
  }));

  const unit = unitLabel(progress.unit === MINUTES_UNIT ? "分" : progress.unit); // i18n-exempt: unit key
  const outcomes = toLines(room.expectedOutcome ?? "");

  return (
    <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
      <Animated.View style={[styles.banner, { height: BANNER + insets.top }, banner]}>
        <CoverArt cover={room.cover} photo={room.coverPhoto ?? photos[photos.length - 1]?.photo} theme={room.theme} iconSize={64} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(10,30,60,0.12)" }]} />
      </Animated.View>

      <View style={[styles.sheet, { backgroundColor: c.bg }]}>
        <Animated.View entering={enter(0)} style={styles.hero}>
          <View style={[styles.trophy, { backgroundColor: ended ? palette.leaf500 : palette.sun400, borderColor: c.bg }, shadow("float", c.shadow)]}>
            <Text style={{ fontSize: 40, lineHeight: 48 }}>{ended ? "🏆" : "⛵"}</Text>
          </View>
          <Text variant="title" align="center" style={{ marginTop: 10 }} accessibilityRole="header">
            {room.name}
          </Text>
          <Text variant="caption" color="textMuted" tabular style={{ marginTop: 2 }}>
            {dateRangeText(summary)}
          </Text>
          {!ended && (
            <View style={[styles.preview, { backgroundColor: palette.sun100 }]}>
              <Text variant="micro" style={{ color: palette.sun700 }}>
                {tr("summary.previewTheJourneyIsStill")}
              </Text>
            </View>
          )}
        </Animated.View>

        {/* 數字 */}
        <Animated.View entering={enter(1)} style={styles.stats}>
          <Stat emoji="👥" label={tr("common.buddy")} value={members.length} />
          <Stat emoji="📅" label={ended ? tr("common.days") : tr("summary.dayDaysTotal", { totalDays: summary.totalDays })} value={ended ? summary.totalDays : elapsedDays} />
          {progress.enabled ? <Stat emoji="🎯" label={tr("summary.completion")} value={Math.round(progress.ratio * 100)} suffix="%" tint={palette.leaf600} /> : <Stat emoji="🤝" label={tr("summary.personDaysOfAction")} value={totalActiveDays(summary)} tint={palette.leaf600} />}
          <Stat emoji="⏳" label={tr("summary.total", { unit })} value={progress.completed} />
          <Stat emoji="📷" label={tr("common.photos")} value={summary.photoCount} />
          <Stat emoji="📝" label={tr("summary.reflections")} value={journalCount} />
        </Animated.View>
        {progress.enabled && (
          <Animated.View entering={enter(2)} style={[styles.card, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
            <View style={styles.rowBetween}>
              <Text variant="section">{tr("summary.sharedProgress")}</Text>
              <Text variant="caption" style={{ color: progress.finished ? palette.leaf600 : c.textMuted, fontWeight: "800" }}>
                {progress.ratio > 1 && room.goalType !== "checklist" ? tr("summary.overTheGoal") : progress.finished ? tr("summary.goalReached") : formatPercent(progress.ratio)}
              </Text>
            </View>
            <View style={{ marginTop: 10 }}>
              <Bar ratio={Math.min(1, progress.ratio)} color={progress.finished ? palette.leaf500 : palette.sea500} height={12} />
            </View>
            <Text variant="caption" color="textMuted" style={{ marginTop: 8 }}>
              {tr("summary.togetherWeLoggedGoal", { number: formatNumber(progress.completed), unit: unitLabel(progress.unit, progress.completed), number2: formatNumber(progress.target), unit2: unitLabel(progress.unit, progress.target) })}
            </Text>
          </Animated.View>
        )}

        {/* 最後感想＋旅程回顧（M4） */}
        <SummaryReflections room={room} />

        {/* 精彩瞬間 */}
        {photos.length > 0 && (
          <Animated.View entering={enter(3)}>
            <Section title={tr("summary.highlights", { photoCount: summary.photoCount })} />
            <Collage photos={photos} onOpen={(p) => setComments({ kind: p.kind, id: p.id, roomId: p.roomId, userId: p.userId, photo: p.photo, caption: p.caption, large: true, siblings: toTargets(photos) })} />
          </Animated.View>
        )}

        {/* 出發的時候 */}
        {(!!room.mission || !!room.motivation.trim() || outcomes.length > 0) && (
          <Animated.View entering={enter(4)}>
            <Section title={tr("summary.whenWeSetOff")} />
            <View style={[styles.card, { backgroundColor: c.surface, marginTop: 0, gap: 12 }, shadow("card", c.shadow)]}>
              {!!room.mission && <Line emoji="🎯" text={room.mission} strong />}
              {!!room.motivation.trim() && <Line emoji="🧭" text={room.motivation} />}
              {outcomes.length > 0 && (
                <View style={{ gap: 6 }}>
                  <Text variant="caption" color="textMuted" style={{ fontWeight: "700" }}>
                    {tr("summary.whatWeHopedToLeave")}
                  </Text>
                  {outcomes.map((l, i) => (
                    <Text key={i} variant="callout">
                      ✓ {l}
                    </Text>
                  ))}
                </View>
              )}
            </View>
          </Animated.View>
        )}

        {/* 夥伴 */}
        <Section title={tr("common.buddy")} />
        <View style={[styles.card, { backgroundColor: c.surface, marginTop: 0, paddingVertical: 6 }, shadow("card", c.shadow)]}>
          {members.map(({ member, contributed, activeDays, photos: pc }, i) => (
            <View key={member.userId} style={[styles.member, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }]} accessible accessibilityLabel={tr("summary.loggedDaysContributedPhotos", { v: member.userId === me ? tr("common.me") : member.profile.displayName, activeDays, number: formatNumber(contributed), unit, pc })}>
              <Ring ratio={elapsedDays > 0 ? activeDays / elapsedDays : 0} color={palette.sea500} size={54} stroke={4}>
                <Avatar profile={member.profile} size={42} />
              </Ring>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {member.userId === me ? tr("common.me") : member.profile.displayName}
                </Text>
                <Text variant="caption" color="textMuted">
                  {tr("summary.loggedDays", { activeDays, elapsedDays })}</Text>
              </View>
              <View style={{ alignItems: "flex-end", gap: 2 }}>
                <Text variant="callout" tabular style={{ fontWeight: "800" }}>
                  {formatNumber(contributed)} <Text variant="caption" color="textMuted">{unit}</Text>
                </Text>
                {pc > 0 && (
                  <Text variant="micro" color="textMuted" style={{ fontWeight: "600" }}>
                    📷 {pc}
                  </Text>
                )}
              </View>
            </View>
          ))}
        </View>

        {completedMilestones.length > 0 && (
          <>
            <Section title={tr("summary.milestones", { count: completedMilestones.length })} />
            <View style={[styles.card, { backgroundColor: c.surface, marginTop: 0, gap: 10 }, shadow("card", c.shadow)]}>
              {completedMilestones.map((m) => (
                <View key={m.id} style={styles.rowGap}>
                  <View style={[styles.dot, { backgroundColor: palette.leaf500 }]}>
                    <Text style={{ color: "#fff", fontWeight: "800", fontSize: 12 }}>✓</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text variant="callout" style={{ fontWeight: "700" }}>
                      {m.title}
                    </Text>
                    <Text variant="micro" color="textMuted" style={{ fontWeight: "500" }}>
                      {m.completedAt ? `${formatDateShort(toDateKey(new Date(m.completedAt)))} · ` : ""}
                      {m.completedBy === me ? tr("common.me") : (profiles.get(m.completedBy ?? "")?.displayName ?? tr("common.buddy"))}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </>
        )}

        {sharedJournal.length > 0 && (
          <>
            <Section title={tr("summary.reflections2", { journalCount })} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={JOURNAL_W + 12} decelerationRate="fast" contentContainerStyle={{ paddingHorizontal: space.md, gap: 12 }}>
              {pickJournal(sharedJournal).map((j) => {
                const p = profiles.get(j.userId);
                return (
                  <View key={j.id} style={[styles.journal, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
                    <Text style={{ fontSize: 20, color: palette.coral400 }}>❝</Text>
                    <Text variant="callout" numberOfLines={5} style={{ flex: 1, marginTop: 4, lineHeight: 22 }}>
                      {j.content}
                    </Text>
                    <View style={[styles.rowGap, { marginTop: 10 }]}>
                      <Avatar profile={p} size={24} />
                      <Text variant="caption" numberOfLines={1} style={{ flex: 1, fontWeight: "700" }}>
                        {j.userId === me ? tr("common.me") : (p?.displayName ?? tr("common.buddy"))}
                      </Text>
                      <Text variant="micro" color="textMuted" tabular>
                        {formatDateShort(j.entryDate)}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </>
        )}

        {highlights.length > 0 && (
          <>
            <Section title={tr("summary.keyMoments")} />
            <View style={[styles.card, { backgroundColor: c.surface, marginTop: 0 }, shadow("card", c.shadow)]}>
              {highlights.map((a, i) => {
                const end = a.activityType === "journey_ended";
                const last = i === highlights.length - 1;
                return (
                  <View key={a.id} style={styles.rowGap}>
                    <View style={{ alignItems: "center", alignSelf: "stretch" }}>
                      <View style={[styles.dot, { backgroundColor: end ? palette.sun400 : palette.leaf100 }]}>
                        <Text style={{ fontSize: 13 }}>{end ? "🏆" : "🚩"}</Text>
                      </View>
                      {!last && <View style={[styles.rail, { backgroundColor: palette.leaf100 }]} />}
                    </View>
                    <View style={{ flex: 1, paddingBottom: last ? 0 : 16 }}>
                      <Text variant="callout" style={{ fontWeight: "700" }}>
                        {end ? tr("summary.reachedTheFinishLine") : tr("summary.sharedProgress2", { v: String((a.metadata as { percent?: number }).percent ?? "") })}
                      </Text>
                      <Text variant="micro" color="textMuted" tabular style={{ fontWeight: "500" }}>
                        {formatDateShort(toDateKey(new Date(a.createdAt)))}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        )}

        <View style={[styles.card, styles.closing, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
          <Mascot mood={ended ? "clap" : "wave"} size={84} />
          <Text variant="headline" align="center" style={{ marginTop: 8 }}>
            {ended ? tr("summary.weFinishedThisJourneyTogether") : tr("summary.wereStillMovingForwardTogether")}
          </Text>
          <Text variant="caption" color="textMuted" style={{ marginTop: 4 }}>
            {tr("summary.thankYouToEveryBuddy")}
          </Text>
        </View>

        <Section title={tr("summary.resultsCard")} />
        <CardStage>
          <ShareCard ref={cardRef} summary={summary} />
        </CardStage>
        <View style={{ gap: 10, paddingHorizontal: space.md, marginTop: 22 }}>
          <ShareCardButton target={cardRef} roomName={room.name} />
          <Button title={tr("summary.startTheNextJourney")} variant="secondary" icon={<Plus size={18} color={c.text} />} onPress={() => router.push("/room/new" as Href)} />
        </View>
      </View>
      <CommentsSheet target={comments} onClose={() => setComments(null)} />
    </Animated.ScrollView>
  );
}

const JOURNAL_W = 260;

function Section({ title }: { title: string }) {
  return (
    <Text variant="section" style={styles.section}>
      {title}
    </Text>
  );
}

const Stat = memo(function Stat({ emoji, label, value, suffix = "", tint }: { emoji: string; label: string; value: number; suffix?: string; tint?: string }) {
  useLocale();
  const { c } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: c.surface }, shadow("card", c.shadow)]} accessible accessibilityLabel={`${label} ${formatNumber(value)}${suffix}`}>
      <Text style={{ fontSize: 18 }}>{emoji}</Text>
      <CountUp value={value} suffix={suffix} style={{ fontSize: 24, lineHeight: 30, color: tint ?? c.text }} />
      <Text variant="micro" color="textMuted" numberOfLines={1} style={{ fontWeight: "600" }}>
        {label}
      </Text>
    </View>
  );
});

function Line({ emoji, text, strong }: { emoji: string; text: string; strong?: boolean }) {
  return (
    <View style={styles.rowGap}>
      <Text style={{ fontSize: 18, lineHeight: 24 }}>{emoji}</Text>
      <Text variant={strong ? "bodyStrong" : "callout"} style={{ flex: 1, lineHeight: 23 }}>
        {text}
      </Text>
    </View>
  );
}

/** 照片拼貼：第一張大拍立得，其他小拍立得兩兩散落（依 id 固定微歪）；點開看留言 */
function Collage({ photos, onOpen }: { photos: JourneySummary["photos"]; onOpen: (p: JourneySummary["photos"][number]) => void }) {
  const { tr } = useT();
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const inner = width - space.md * 2;
  const [hero, ...rest] = photos;
  const small = (inner - 12) / 2;
  const polaroid = (p: JourneySummary["photos"][number], w: number, big?: boolean) => {
    const tilt = seeded(p.id) * (big ? 1.5 : 3);
    return (
      <PressableScale key={p.id} tilt={tilt} scaleTo={1.03} haptic="light" onPress={() => onOpen(p)} accessibilityLabel={p.caption ? tr("summary.photo", { caption: p.caption }) : tr("common.photos")} style={{ width: w }}>
        <View style={[styles.polaroid, { backgroundColor: c.paper }, shadow("float", c.shadow)]}>
          <PhotoImage photoRef={p.photo} recyclingKey={`sum-${p.id}`} style={{ width: "100%", aspectRatio: big ? 4 / 3 : 1, borderRadius: 3 }} />
          <View style={styles.polaroidCap}>
            <Text variant="micro" numberOfLines={1} style={{ color: c.textMuted, fontWeight: "600", flex: 1 }}>
              {p.caption || p.task?.title || " "}
            </Text>
            <Text variant="micro" color="textFaint" tabular style={{ fontWeight: "500" }}>
              {formatDateShort(p.date)}
            </Text>
          </View>
        </View>
      </PressableScale>
    );
  };
  return (
    <View style={{ paddingHorizontal: space.md, gap: 14 }}>
      {hero && polaroid(hero, inner, true)}
      <View style={styles.grid}>{rest.map((p) => polaroid(p, small))}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  missing: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: space.xl },
  banner: { width: "100%", overflow: "hidden" },
  sheet: { marginTop: -28, borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl, paddingTop: 1 },
  hero: { alignItems: "center", paddingHorizontal: space.page },
  trophy: { width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center", marginTop: -42, borderWidth: 4 },
  preview: { marginTop: 8, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.pill },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: 10, paddingHorizontal: space.md, marginTop: 20 },
  stat: { width: "31%", flexGrow: 1, borderRadius: radii.lg, paddingVertical: 12, paddingHorizontal: 10, alignItems: "center", gap: 2 },
  card: { marginHorizontal: space.md, marginTop: 14, borderRadius: radii.card, padding: 16 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  section: { paddingHorizontal: space.page, marginTop: 26, marginBottom: 10 },
  member: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  rowGap: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  dot: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  rail: { width: 2, flex: 1, borderRadius: 1, marginTop: 2 },
  journal: { width: JOURNAL_W, minHeight: 170, borderRadius: radii.card, padding: 16 },
  closing: { alignItems: "center", paddingVertical: 24, marginTop: 26 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 14 },
  polaroid: { borderRadius: 6, padding: 7, paddingBottom: 4 },
  polaroidCap: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 2, paddingVertical: 7 },
});
