/**
 * 我的一週／一個月回顧 `/recap?period=week|month&offset=0`（M4）：5 張故事卡，每張都能分享成 1080×1920 的限時動態圖。
 *
 *   1. 封面：期間＋這段期間的照片拼貼（拍立得散落）
 *   2. 數字：專注分鐘（滾動）、打卡次數、有紀錄的天數、每天的長條圖、和上一段比
 *   3. 連續：這段期間最長連續、現在的 🔥、最拚的一天
 *   4. 旅程＋一句話：花最多時間的旅程、從我自己的心得／打卡留言挑的一句
 *   5. 為你加油的人：表情＋留言最多的 3 個人，收到幾個表情／留言，結尾
 * 數字都來自 @paipai/core/recap（只用自己的紀錄算，沒有 AI）。沒有任何紀錄 → 一張「還在暖身」的卡＋去拍一張。
 * 入口：我 › 數字下面的「本週回顧」、旅程 › 進度、推播「你的一週回顧好了」。
 */
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { router, type Href } from "expo-router";
import { formatDateShort, formatDateLong } from "@paipai/core/dates";
import { formatMinutes } from "@paipai/core/format";
import { personalRecap, recapRange, type PersonalRecap, type RecapPeriod } from "@paipai/core/recap";
import { selectState, useData } from "@/data/store";
import { palette } from "@/theme";
import { Avatar } from "@/ui/Avatar";
import { Screen } from "@/ui/Screen";
import { Skeleton } from "@/ui/Skeleton";
import { monthShort, useT } from "@/i18n";
import { StoryDeck, type StoryCard } from "@/features/storycards/StoryDeck";
import { Bars, Big, Brand, Polaroid, Rise, Seal, T } from "@/features/storycards/parts";

const SCATTER = [
  { x: 18, y: 150, r: -7, s: 150 },
  { x: 176, y: 128, r: 6, s: 140 },
  { x: 40, y: 330, r: 4, s: 130 },
  { x: 186, y: 318, r: -5, s: 136 },
];

export function RecapScreen({ period, offset }: { period: RecapPeriod; offset: number }) {
  const { tr, locale } = useT();
  const state = useData(selectState);
  const recap = useMemo(() => (state ? personalRecap(state, recapRange(state, period, offset)) : null), [state, period, offset]);
  const close = () => (router.canGoBack() ? router.back() : router.replace("/me" as Href));
  const cards = useMemo(() => (recap ? buildCards(recap, tr, locale) : []), [recap, tr, locale]);

  if (!recap) {
    return (
      <Screen edges={["top", "bottom"]} style={{ backgroundColor: palette.sea900 }}>
        <View style={{ flex: 1, padding: 24, gap: 14, justifyContent: "center" }}>
          <Skeleton width="100%" height={480} radius={22} />
        </View>
      </Screen>
    );
  }

  const empty = recap.checkIns === 0 && recap.photoCount === 0;
  return (
    <StoryDeck
      cards={cards}
      onClose={close}
      testID="recap"
      shareTitle={tr(period === "week" ? "recap.shareWeek" : "recap.shareMonth")}
      finishLabel={empty ? tr("recap.goSnap") : undefined}
      onFinish={empty ? () => router.replace("/" as Href) : undefined}
    />
  );
}

type Tr = ReturnType<typeof useT>["tr"];

function rangeText(r: PersonalRecap) {
  return `${formatDateShort(r.range.start)} – ${formatDateShort(r.range.end)}`;
}

function buildCards(r: PersonalRecap, tr: Tr, _locale: string): StoryCard[] {
  const week = r.range.period === "week";
  const title = week ? tr("recap.yourWeek") : tr("recap.yourMonth", { month: monthShort(Number(r.range.start.slice(5, 7))) });
  if (r.checkIns === 0 && r.photoCount === 0) {
    return [
      {
        key: "empty",
        colors: [palette.sea400, palette.sea700],
        render: ({ u }) => (
          <View style={[styles.center, { padding: 28 * u }]}>
            <Rise i={0}>
              <Seal u={u} mood="sleepy" size={140} />
            </Rise>
            <Rise i={1}>
              <T u={u} size={28} weight="900" align="center" style={{ marginTop: 18 * u }}>
                {tr(week ? "recap.emptyWeekTitle" : "recap.emptyMonthTitle")}
              </T>
            </Rise>
            <Rise i={2}>
              <T u={u} size={16} weight="600" align="center" color="rgba(255,255,255,0.85)" style={{ marginTop: 10 * u }}>
                {tr("recap.emptyBody")}
              </T>
            </Rise>
            <Brand u={u} />
          </View>
        ),
      },
    ];
  }

  const cards: StoryCard[] = [];

  // 1. 封面
  cards.push({
    key: "cover",
    colors: [palette.sea400, palette.sea700],
    render: ({ u }) => (
      <View style={{ flex: 1, padding: 24 * u }}>
        <Rise i={0}>
          <T u={u} size={14} weight="800" color="rgba(255,255,255,0.8)" style={{ letterSpacing: 2 * u }}>
            {rangeText(r)}
          </T>
          <T u={u} size={38} weight="900" style={{ marginTop: 4 * u }}>
            {title}
          </T>
        </Rise>
        {r.photos.slice(-4).map((p, i) => (
          <Rise key={p.id} i={1 + i} from="zoom" style={{ position: "absolute", left: SCATTER[i].x * u, top: SCATTER[i].y * u }}>
            <Polaroid u={u} photoRef={p.photo} size={SCATTER[i].s - 16} rotate={SCATTER[i].r} tape={i} />
          </Rise>
        ))}
        {r.photos.length === 0 ? (
          <View style={[styles.center, { flex: 1 }]}>
            <Seal u={u} mood="wave" size={150} />
          </View>
        ) : null}
        <View style={{ position: "absolute", left: 24 * u, right: 24 * u, bottom: 52 * u }}>
          <Rise i={5}>
            <T u={u} size={20} weight="800">
              {r.photoCount > 0 ? tr("recap.photosLine", { count: r.photoCount }) : tr("recap.checkInsLine", { count: r.checkIns })}
            </T>
            <T u={u} size={14} weight="600" color="rgba(255,255,255,0.8)" style={{ marginTop: 4 * u }}>
              {tr("recap.tapToSee")}
            </T>
          </Rise>
        </View>
        <Brand u={u} />
      </View>
    ),
  });

  // 2. 數字
  cards.push({
    key: "numbers",
    colors: [palette.sun400, "#ff9a62"],
    render: ({ u }) => (
      <View style={{ flex: 1, padding: 26 * u, paddingTop: 40 * u }}>
        <Rise i={0}>
          <T u={u} size={18} weight="800" color={palette.ink900}>
            {tr(week ? "recap.thisWeekYouFocused" : "recap.thisMonthYouFocused")}
          </T>
        </Rise>
        <Rise i={1}>
          <Big u={u} value={r.minutes} size={88} color={palette.ink900} />
          <T u={u} size={18} weight="800" color={palette.ink900}>
            {tr("recap.minutesUnit", { count: r.minutes })}
            {r.minutes >= 60 ? `  ·  ${formatMinutes(r.minutes)}` : ""}
          </T>
        </Rise>
        {r.minutesChange !== null ? (
          <Rise i={2} style={{ alignSelf: "flex-start", marginTop: 12 * u }}>
            <View style={[styles.chip, { paddingHorizontal: 12 * u, height: 30 * u, borderRadius: 15 * u, backgroundColor: "rgba(23,35,49,0.12)" }]}>
              <T u={u} size={13} weight="800" color={palette.ink900}>
                {r.minutesChange >= 0
                  ? tr(week ? "recap.upVsLastWeek" : "recap.upVsLastMonth", { pct: r.minutesChange })
                  : tr(week ? "recap.downVsLastWeek" : "recap.downVsLastMonth", { pct: -r.minutesChange })}
              </T>
            </View>
          </Rise>
        ) : null}
        <View style={{ flexDirection: "row", gap: 12 * u, marginTop: 26 * u }}>
          <Rise i={3} style={{ flex: 1 }}>
            <Stat u={u} value={r.checkIns} label={tr("recap.checkIns")} />
          </Rise>
          <Rise i={4} style={{ flex: 1 }}>
            <Stat u={u} value={r.activeDays} label={tr("recap.activeDaysOf", { total: r.totalDays })} />
          </Rise>
        </View>
        <View style={{ marginTop: 28 * u }}>
          <Bars u={u} values={r.days.map((d) => d.minutes || d.checkIns * 5)} height={110} color={palette.ink900} dim="rgba(23,35,49,0.15)" />
          {week ? (
            <View style={{ flexDirection: "row", marginTop: 6 * u }}>
              {r.days.map((d) => (
                <T key={d.date} u={u} size={11} weight="700" color="rgba(23,35,49,0.6)" align="center" style={{ flex: 1 }}>
                  {formatDateShort(d.date)}
                </T>
              ))}
            </View>
          ) : null}
        </View>
        <Brand u={u} color="rgba(23,35,49,0.6)" />
      </View>
    ),
  });

  // 3. 連續
  cards.push({
    key: "streak",
    colors: [palette.coral400, "#b83280"],
    render: ({ u }) => (
      <View style={[styles.center, { flex: 1, padding: 26 * u }]}>
        <Rise i={0} from="zoom">
          <T u={u} size={84} align="center">
            🔥
          </T>
        </Rise>
        <Rise i={1}>
          <View style={{ alignItems: "center" }}>
            <Big u={u} value={r.longestRun} size={96} />
            <T u={u} size={20} weight="800" align="center">
              {tr("recap.daysInARow", { count: r.longestRun })}
            </T>
          </View>
        </Rise>
        <Rise i={2}>
          <T u={u} size={15} weight="600" align="center" color="rgba(255,255,255,0.85)" style={{ marginTop: 10 * u }}>
            {r.currentStreak > 0 ? tr("recap.currentStreak", { count: r.currentStreak }) : tr("recap.streakRestart")}
          </T>
        </Rise>
        {r.bestDay ? (
          <Rise i={3} style={{ marginTop: 34 * u, alignSelf: "stretch" }}>
            <View style={[styles.panel, { padding: 16 * u, borderRadius: 18 * u }]}>
              <T u={u} size={13} weight="800" color="rgba(255,255,255,0.75)">
                {tr("recap.bestDay")}
              </T>
              <T u={u} size={22} weight="900" style={{ marginTop: 2 * u }}>
                {formatDateLong(r.bestDay.date)}
              </T>
              <T u={u} size={15} weight="700" color="rgba(255,255,255,0.9)">
                {r.bestDay.minutes > 0 ? formatMinutes(r.bestDay.minutes) : tr("recap.checkInsLine", { count: r.bestDay.checkIns })}
              </T>
            </View>
          </Rise>
        ) : null}
        <Brand u={u} />
      </View>
    ),
  });

  // 4. 旅程＋一句話
  cards.push({
    key: "journey",
    colors: [palette.leaf500, palette.sea600],
    render: ({ u }) => (
      <View style={{ flex: 1, padding: 26 * u, paddingTop: 44 * u }}>
        {r.topJourney ? (
          <Rise i={0}>
            <T u={u} size={14} weight="800" color="rgba(255,255,255,0.8)" style={{ letterSpacing: 1 * u }}>
              {r.journeys > 1 ? tr("recap.topJourneyOf", { count: r.journeys }) : tr("recap.yourJourney")}
            </T>
            <T u={u} size={30} weight="900" lines={2} style={{ marginTop: 4 * u }}>
              {r.topJourney.room.name}
            </T>
            <T u={u} size={16} weight="700" color="rgba(255,255,255,0.9)" style={{ marginTop: 4 * u }}>
              {r.topJourney.minutes > 0
                ? tr("recap.journeyMinutes", { time: formatMinutes(r.topJourney.minutes), count: r.topJourney.checkIns })
                : tr("recap.checkInsLine", { count: r.topJourney.checkIns })}
            </T>
          </Rise>
        ) : null}
        <View style={{ flex: 1, justifyContent: "center" }}>
          {r.quote ? (
            <Rise i={2}>
              <T u={u} size={64} weight="900" color="rgba(255,255,255,0.35)" style={{ marginBottom: -24 * u }}>
                “
              </T>
              <T u={u} size={24} weight="800" lines={6}>
                {r.quote.text}
              </T>
              <T u={u} size={13} weight="700" color="rgba(255,255,255,0.75)" style={{ marginTop: 10 * u }}>
                {tr("recap.youWrote", { date: formatDateShort(r.quote.date) })}
              </T>
            </Rise>
          ) : (
            <Rise i={2} style={{ alignItems: "center" }}>
              <Seal u={u} mood="happy" size={120} />
              <T u={u} size={18} weight="800" align="center" style={{ marginTop: 12 * u }}>
                {tr("recap.noQuote")}
              </T>
            </Rise>
          )}
        </View>
        <Brand u={u} />
      </View>
    ),
  });

  // 5. 為你加油的人＋結尾
  cards.push({
    key: "cheers",
    colors: [palette.sea600, palette.sea900],
    render: ({ u }) => (
      <View style={{ flex: 1, padding: 26 * u, paddingTop: 44 * u }}>
        <Rise i={0}>
          <T u={u} size={26} weight="900">
            {r.cheerers.length ? tr("recap.cheeredMost") : tr("recap.keepGoing")}
          </T>
        </Rise>
        <View style={{ gap: 12 * u, marginTop: 20 * u }}>
          {r.cheerers.map((c, i) => (
            <Rise key={c.profile.id} i={1 + i}>
              <View style={[styles.panel, styles.row, { padding: 12 * u, borderRadius: 16 * u, gap: 12 * u }]}>
                <T u={u} size={18} weight="900" color="rgba(255,255,255,0.7)" style={{ width: 22 * u }}>
                  {i + 1}
                </T>
                <Avatar profile={c.profile} size={44 * u} />
                <T u={u} size={18} weight="800" lines={1} style={{ flex: 1 }}>
                  {c.profile.displayName}
                </T>
                <T u={u} size={15} weight="800" color={palette.sun400}>
                  {tr("recap.cheersCount", { count: c.count })}
                </T>
              </View>
            </Rise>
          ))}
        </View>
        {r.reactionsReceived + r.commentsReceived > 0 ? (
          <Rise i={4}>
            <T u={u} size={15} weight="700" color="rgba(255,255,255,0.85)" style={{ marginTop: 16 * u }}>
              {tr("recap.receivedLine", { reactions: r.reactionsReceived, comments: r.commentsReceived })}
            </T>
          </Rise>
        ) : null}
        <View style={{ flex: 1, justifyContent: "flex-end", alignItems: "center", paddingBottom: 40 * u }}>
          <Rise i={5} style={{ alignItems: "center" }}>
            <Seal u={u} mood="clap" size={110} />
            <T u={u} size={20} weight="900" align="center" style={{ marginTop: 10 * u }}>
              {tr(week ? "recap.seeYouNextWeek" : "recap.seeYouNextMonth")}
            </T>
          </Rise>
        </View>
        <Brand u={u} />
      </View>
    ),
  });
  return cards;
}

function Stat({ u, value, label }: { u: number; value: number; label: string }) {
  return (
    <View style={{ padding: 14 * u, borderRadius: 18 * u, backgroundColor: "rgba(255,255,255,0.55)" }}>
      <Big u={u} value={value} size={36} color={palette.ink900} />
      <T u={u} size={13} weight="800" color="rgba(23,35,49,0.7)">
        {label}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  chip: { alignItems: "center", justifyContent: "center" },
  panel: { backgroundColor: "rgba(255,255,255,0.14)" },
  row: { flexDirection: "row", alignItems: "center" },
});
