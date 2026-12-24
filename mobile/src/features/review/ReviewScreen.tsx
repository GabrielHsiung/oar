/**
 * 旅程回顧 `/room/[roomId]/review`（M4）：旅程結束時先問「最後感想」，再把這段路整理成 6 張故事卡（每張都能分享成限時動態圖）。
 *
 *   寫感想：一段文字（有幾個開頭可以點）、心情 emoji、選填一張照片 → 存到 journey_reflections（同房間的人看得到）
 *   1. 封面：房名、期間、天數與打卡次數
 *   2. 第一張 vs 最後一張照片（第幾天、當時寫的話）
 *   3. 專注分鐘：總數、每天（或每週）的長條圖、第一週和最後一週每天平均的變化
 *   4. 里程碑：第一次打卡、分鐘門檻、連續天數、最拚的一天、最後一次打卡
 *   5. 你寫下的話：從自己的心得與打卡留言挑第一則、中間、最後一則
 *   6. 最後感想：我的＋夥伴們的
 * 全部從自己的紀錄算（@paipai/core/recap journeyReview），沒有 AI。
 * 進行中的旅程也能看（預覽），但不會先問感想。
 * 給其他畫面用：openJourneyReview(roomId)（./index.ts）。
 */
import { useMemo, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { router, type Href } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ImagePlus, X } from "lucide-react-native";
import { diffDays, formatDateShort } from "@paipai/core/dates";
import { formatMinutes } from "@paipai/core/format";
import { journeyIsOver, journeyReview, type JourneyReview, type Milestone } from "@paipai/core/recap";
import { getProfile } from "@paipai/core/selectors";
import type { PrototypeState } from "@paipai/core/types";
import { selectState, useData } from "@/data/store";
import { squareJpeg } from "@/features/camera/capture";
import { PhotoImage } from "@/features/social/PhotoImage";
import { StoryDeck, type StoryCard } from "@/features/storycards/StoryDeck";
import { Bars, Big, Brand, Polaroid, Rise, Seal, T } from "@/features/storycards/parts";
import { haptics } from "@/lib/haptics";
import { palette, radii, useTheme } from "@/theme";
import { Avatar } from "@/ui/Avatar";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { useT } from "@/i18n";
import { MOODS, saveReflection, useReflections, type Reflection } from "./reflections";

type Tr = ReturnType<typeof useT>["tr"];

export function ReviewScreen({ roomId, write }: { roomId: string; write?: boolean }) {
  const { tr, locale } = useT();
  const state = useData(selectState);
  const review = useMemo(() => (state ? journeyReview(state, roomId) : null), [state, roomId]);
  const { list } = useReflections(roomId);
  const me = state?.currentUserId ?? "";
  const mine = list?.find((r) => r.userId === me) ?? null;
  const [phase, setPhase] = useState<"auto" | "write" | "story">(write ? "write" : "auto");

  const close = () => (router.canGoBack() ? router.back() : router.replace(`/room/${roomId}` as Href));

  if (!state || !review || list === null) {
    if (state && !review) return <Missing onClose={close} />;
    return <Screen edges={["top", "bottom"]} style={{ backgroundColor: palette.sea900 }} statusBar="light" />;
  }

  const over = journeyIsOver(review.room);
  const showForm = phase === "write" || (phase === "auto" && over && !mine);
  if (showForm) {
    return <ReflectionForm review={review} existing={mine} onDone={() => setPhase("story")} onSkip={() => setPhase("story")} onClose={close} />;
  }
  const cards = buildCards(state, review, list, me, over, tr);
  return (
    <StoryDeck
      key={locale}
      cards={cards}
      onClose={close}
      testID="review"
      shareTitle={tr("review.shareTitle", { room: review.room.name })}
      finishLabel={mine ? tr("review.seeResults") : tr("review.writeMine")}
      onFinish={() => (mine ? router.replace(`/room/${roomId}/summary` as Href) : setPhase("write"))}
    />
  );
}

function Missing({ onClose }: { onClose: () => void }) {
  const { tr } = useT();
  return (
    <Screen edges={["top", "bottom"]}>
      <View style={[styles.center, { padding: 24 }]}>
        <Mascot mood="sleepy" size={112} />
        <Text variant="headline" style={{ marginTop: 14 }}>
          {tr("summary.couldntFindThisJourney")}
        </Text>
        <Button title={tr("summary.backToJourney")} variant="secondary" onPress={onClose} style={{ marginTop: 20, alignSelf: "stretch" }} />
      </View>
    </Screen>
  );
}

/* ───────────────────────── 寫最後感想 ───────────────────────── */

const STARTERS = ["review.starterChange", "review.starterThanks", "review.starterNext", "review.starterProud"] as const;

function ReflectionForm({ review, existing, onDone, onSkip, onClose }: { review: JourneyReview; existing: Reflection | null; onDone: () => void; onSkip: () => void; onClose: () => void }) {
  const { tr } = useT();
  const { c } = useTheme();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const state = useData(selectState)!;
  const [text, setText] = useState(existing?.content ?? "");
  const [mood, setMood] = useState<string | null>(existing?.mood ?? null);
  const [photo, setPhoto] = useState<string | null>(existing?.photo ?? null);
  const [busy, setBusy] = useState(false);
  const { room } = review;

  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.9 }).catch(() => null);
    const a = res && !res.canceled ? res.assets[0] : null;
    if (!a) return;
    const sq = await squareJpeg(a.uri, a.width, a.height).catch(() => null);
    if (sq) setPhoto(sq.uri);
  };

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    const err = await saveReflection(room.id, { content: text, photo, mood, userId: state.currentUserId });
    setBusy(false);
    if (err) {
      haptics.warning();
      toast(err);
      return;
    }
    haptics.success();
    toast(tr("review.saved"));
    onDone();
  };

  const local = photo && /^(file|content):/.test(photo);
  return (
    <Screen edges={["top"]}>
      <View style={styles.formTop}>
        <PressableScale onPress={onClose} hitSlop={12} accessibilityLabel={tr("common.close")} style={styles.iconBtn} testID="review-form-close">
          <X size={22} color={c.text} strokeWidth={2.4} />
        </PressableScale>
      </View>
      <KeyboardAwareScrollView bottomOffset={24} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 32 }}>
        <Animated.View entering={FadeInDown.duration(420)} style={{ alignItems: "center" }}>
          <Mascot mood="clap" size={96} />
          <Text variant="title" align="center" style={{ marginTop: 10 }}>
            {tr("review.arrivedTitle", { room: room.name })}
          </Text>
          <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 6 }}>
            {tr("review.arrivedSub", { days: review.totalDays, count: review.checkIns })}
          </Text>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(120).duration(420)} style={{ marginTop: 22 }}>
          <Text variant="section">{tr("review.finalThoughts")}</Text>
          <View style={styles.starters}>
            {STARTERS.map((k) => (
              <PressableScale
                key={k}
                haptic="select"
                onPress={() => setText((t) => (t.trim() ? `${t.trim()}\n${tr(k)}` : tr(k)))}
                style={[styles.starter, { backgroundColor: c.surfaceMuted }]}
              >
                <Text variant="caption" style={{ fontWeight: "700" }}>
                  {tr(k)}
                </Text>
              </PressableScale>
            ))}
          </View>
          <TextInput
            value={text}
            onChangeText={setText}
            multiline
            maxLength={2000}
            placeholder={tr("review.placeholder")}
            placeholderTextColor={c.textFaint}
            accessibilityLabel={tr("review.finalThoughts")}
            testID="review-input"
            style={[styles.input, { color: c.text, backgroundColor: c.surface, borderColor: c.line }]}
          />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(220).duration(420)} style={{ marginTop: 18 }}>
          <Text variant="section">{tr("review.howDoYouFeel")}</Text>
          <View style={styles.moods}>
            {MOODS.map((m) => {
              const on = mood === m;
              return (
                <PressableScale
                  key={m}
                  haptic="select"
                  onPress={() => setMood(on ? null : m)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  style={[styles.mood, { backgroundColor: on ? palette.sun100 : c.surfaceMuted, borderColor: on ? palette.sun400 : "transparent" }]}
                >
                  <Text style={{ fontSize: 26, lineHeight: 32 }}>{m}</Text>
                </PressableScale>
              );
            })}
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(300).duration(420)} style={{ marginTop: 18 }}>
          <Text variant="section">{tr("review.addPhoto")}</Text>
          {photo ? (
            <View style={styles.photoWrap}>
              {local ? <Image source={{ uri: photo }} style={styles.photo} /> : <PhotoImage photoRef={photo} style={styles.photo} />}
              <PressableScale onPress={() => setPhoto(null)} accessibilityLabel={tr("review.removePhoto")} style={styles.photoX}>
                <X size={16} color="#fff" strokeWidth={2.6} />
              </PressableScale>
            </View>
          ) : (
            <PressableScale onPress={() => void pick()} style={[styles.addPhoto, { borderColor: c.line }]} accessibilityLabel={tr("review.addPhoto")}>
              <ImagePlus size={22} color={c.textMuted} />
              <Text variant="caption" color="textMuted">
                {tr("review.addPhotoHint")}
              </Text>
            </PressableScale>
          )}
        </Animated.View>

        <View style={{ gap: 8, marginTop: 26 }}>
          <Button title={busy ? tr("review.saving") : tr("review.makeMyReview")} busy={busy} disabled={!text.trim() && !photo} onPress={() => void submit()} testID="review-submit" />
          <Button title={existing ? tr("review.backToReview") : tr("review.skipForNow")} variant="ghost" onPress={onSkip} testID="review-skip" />
        </View>
      </KeyboardAwareScrollView>
    </Screen>
  );
}

/* ───────────────────────── 故事卡 ───────────────────────── */

const MS_EMOJI: Record<Milestone["kind"], string> = {
  first_check_in: "🚩",
  first_photo: "📸",
  minutes: "⏱️",
  streak: "🔥",
  best_day: "🏆",
  last_check_in: "🏁",
};

function milestoneText(m: Milestone, tr: Tr): string {
  switch (m.kind) {
    case "first_check_in":
      return tr("review.msFirstCheckIn");
    case "first_photo":
      return tr("review.msFirstPhoto");
    case "minutes":
      return tr("review.msMinutes", { time: formatMinutes(m.value) });
    case "streak":
      return tr("review.msStreak", { count: m.value });
    case "best_day":
      return tr("review.msBestDay", { time: formatMinutes(m.value) });
    case "last_check_in":
      return tr("review.msLast", { count: m.value });
  }
}

function buildCards(s: PrototypeState, r: JourneyReview, reflections: Reflection[], me: string, over: boolean, tr: Tr): StoryCard[] {
  const dayNo = (d: string) => diffDays(r.start, d) + 1;
  const mine = reflections.find((x) => x.userId === me) ?? null;
  const others = reflections.filter((x) => x.userId !== me);
  const cards: StoryCard[] = [];

  cards.push({
    key: "cover",
    colors: [palette.sea500, palette.sea900],
    render: ({ u }) => (
      <View style={[styles.center, { padding: 26 * u }]}>
        <Rise i={0}>
          <T u={u} size={14} weight="800" align="center" color="rgba(255,255,255,0.8)" style={{ letterSpacing: 2 * u }}>
            {over ? tr("review.yourJourneyReview") : tr("review.previewLabel")}
          </T>
        </Rise>
        <Rise i={1}>
          <T u={u} size={34} weight="900" align="center" lines={3} style={{ marginTop: 8 * u }}>
            {r.room.name}
          </T>
        </Rise>
        <Rise i={2}>
          <T u={u} size={15} weight="700" align="center" color="rgba(255,255,255,0.85)" style={{ marginTop: 6 * u }}>
            {`${formatDateShort(r.start)} – ${formatDateShort(r.end)}`}
          </T>
        </Rise>
        <Rise i={3} from="zoom" style={{ marginVertical: 26 * u }}>
          <View style={{ width: 150 * u, height: 150 * u, borderRadius: 75 * u, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" }}>
            <Seal u={u} mood="clap" size={120} />
          </View>
        </Rise>
        <Rise i={4} style={{ flexDirection: "row", gap: 10 * u }}>
          <Pill u={u} text={tr("review.daysPill", { count: r.totalDays })} />
          <Pill u={u} text={tr("review.checkInsPill", { count: r.checkIns })} />
          {r.photoCount ? <Pill u={u} text={tr("review.photosPill", { count: r.photoCount })} /> : null}
        </Rise>
        <Brand u={u} />
      </View>
    ),
  });

  cards.push({
    key: "photos",
    colors: [palette.sun400, palette.coral400],
    render: ({ u }) => (
      <View style={{ flex: 1, padding: 24 * u, paddingTop: 40 * u }}>
        <Rise i={0}>
          <T u={u} size={26} weight="900" color={palette.ink900}>
            {r.firstPhoto && r.lastPhoto ? tr("review.thenAndNow") : tr("review.yourSnaps")}
          </T>
        </Rise>
        {r.firstPhoto ? (
          <View style={{ flex: 1, justifyContent: "center" }}>
            <Rise i={1} from="zoom" style={{ alignSelf: r.lastPhoto ? "flex-start" : "center" }}>
              <Polaroid u={u} photoRef={r.firstPhoto.photo} size={r.lastPhoto ? 170 : 240} rotate={-5} caption={tr("review.dayN", { n: dayNo(r.firstPhoto.date) }) + (r.firstPhoto.caption ? ` · ${r.firstPhoto.caption}` : "")} />
            </Rise>
            {r.lastPhoto ? (
              <Rise i={2} from="zoom" style={{ alignSelf: "flex-end", marginTop: -40 * u }}>
                <Polaroid u={u} photoRef={r.lastPhoto.photo} size={170} rotate={5} tape={2} caption={tr("review.dayN", { n: dayNo(r.lastPhoto.date) }) + (r.lastPhoto.caption ? ` · ${r.lastPhoto.caption}` : "")} />
              </Rise>
            ) : null}
          </View>
        ) : (
          <View style={[styles.center, { flex: 1 }]}>
            <Seal u={u} mood="happy" size={130} />
            <T u={u} size={18} weight="800" align="center" color={palette.ink900} style={{ marginTop: 12 * u }}>
              {tr("review.noPhotos")}
            </T>
          </View>
        )}
        <Brand u={u} color="rgba(23,35,49,0.6)" />
      </View>
    ),
  });

  cards.push({
    key: "minutes",
    colors: [palette.leaf500, palette.sea700],
    render: ({ u }) => (
      <View style={{ flex: 1, padding: 26 * u, paddingTop: 44 * u }}>
        <Rise i={0}>
          <T u={u} size={18} weight="800">
            {r.minutes > 0 ? tr("review.youFocused") : tr("review.youCheckedIn")}
          </T>
        </Rise>
        <Rise i={1}>
          <Big u={u} value={r.minutes > 0 ? r.minutes : r.checkIns} size={84} />
          <T u={u} size={18} weight="800">
            {r.minutes > 0 ? tr("recap.minutesUnit", { count: r.minutes }) : tr("review.timesUnit", { count: r.checkIns })}
          </T>
        </Rise>
        <View style={{ flex: 1, justifyContent: "center" }}>
          <Bars u={u} values={r.chart.map((x) => x.minutes || x.checkIns * 5)} height={170} />
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 6 * u }}>
            <T u={u} size={12} weight="700" color="rgba(255,255,255,0.7)">
              {formatDateShort(r.start)}
            </T>
            <T u={u} size={12} weight="700" color="rgba(255,255,255,0.7)">
              {r.chartUnit === "week" ? tr("review.perWeek") : tr("review.perDay")}
            </T>
            <T u={u} size={12} weight="700" color="rgba(255,255,255,0.7)">
              {formatDateShort(r.end)}
            </T>
          </View>
        </View>
        <Rise i={3}>
          <View style={[styles.panel, { padding: 16 * u, borderRadius: 18 * u }]}>
            {r.firstWeekAvg > 0 && r.lastWeekAvg > 0 && r.firstWeekAvg !== r.lastWeekAvg ? (
              <T u={u} size={17} weight="800">
                {tr(r.lastWeekAvg > r.firstWeekAvg ? "review.growthUp" : "review.growthSteady", { a: r.firstWeekAvg, b: r.lastWeekAvg })}
              </T>
            ) : (
              <T u={u} size={17} weight="800">
                {tr("review.activeDaysLine", { count: r.activeDays, total: r.totalDays })}
              </T>
            )}
            <T u={u} size={13} weight="700" color="rgba(255,255,255,0.8)" style={{ marginTop: 4 * u }}>
              {tr("review.longestRun", { count: r.longestRun })}
            </T>
          </View>
        </Rise>
        <View style={{ height: 30 * u }} />
        <Brand u={u} />
      </View>
    ),
  });

  if (r.milestones.length) {
    cards.push({
      key: "milestones",
      colors: ["#7c5cff", palette.sea700],
      render: ({ u }) => (
        <View style={{ flex: 1, padding: 26 * u, paddingTop: 44 * u }}>
          <Rise i={0}>
            <T u={u} size={26} weight="900">
              {tr("review.milestones")}
            </T>
          </Rise>
          <View style={{ marginTop: 22 * u }}>
            {r.milestones.map((m, i) => (
              <Rise key={`${m.kind}-${m.value}`} i={1 + i}>
                <View style={[styles.row, { gap: 14 * u, marginBottom: 14 * u }]}>
                  <View style={{ width: 46 * u, height: 46 * u, borderRadius: 23 * u, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center" }}>
                    <T u={u} size={22}>
                      {MS_EMOJI[m.kind]}
                    </T>
                  </View>
                  <View style={{ flex: 1 }}>
                    <T u={u} size={17} weight="800" lines={2}>
                      {milestoneText(m, tr)}
                    </T>
                    <T u={u} size={12} weight="700" color="rgba(255,255,255,0.7)">
                      {tr("review.dayNDate", { n: dayNo(m.date), date: formatDateShort(m.date) })}
                    </T>
                  </View>
                </View>
              </Rise>
            ))}
          </View>
          <Brand u={u} />
        </View>
      ),
    });
  }

  if (r.quotes.length) {
    cards.push({
      key: "quotes",
      colors: [palette.coral400, "#7c5cff"],
      render: ({ u }) => (
        <View style={{ flex: 1, padding: 24 * u, paddingTop: 44 * u }}>
          <Rise i={0}>
            <T u={u} size={26} weight="900">
              {tr("review.wordsYouWrote")}
            </T>
          </Rise>
          <View style={{ flex: 1, justifyContent: "center", gap: 14 * u }}>
            {r.quotes.map((q, i) => (
              <Rise key={`${q.date}-${i}`} i={1 + i} style={{ alignSelf: i % 2 ? "flex-end" : "flex-start", maxWidth: "92%" }}>
                <View style={{ backgroundColor: "#fffdf8", padding: 14 * u, borderRadius: 16 * u, transform: [{ rotate: `${i % 2 ? 1.5 : -1.5}deg` }] }}>
                  <T u={u} size={16} weight="700" color={palette.ink900} lines={5}>
                    {q.text}
                  </T>
                  <T u={u} size={11} weight="800" color={palette.ink500} style={{ marginTop: 6 * u }}>
                    {tr("review.dayNDate", { n: dayNo(q.date), date: formatDateShort(q.date) })}
                  </T>
                </View>
              </Rise>
            ))}
          </View>
          <Brand u={u} />
        </View>
      ),
    });
  }

  cards.push({
    key: "reflection",
    colors: [palette.sea600, palette.sea900],
    render: ({ u }) => (
      <View style={{ flex: 1, padding: 24 * u, paddingTop: 44 * u }}>
        <Rise i={0}>
          <T u={u} size={26} weight="900">
            {tr("review.finalThoughts")}
          </T>
        </Rise>
        {mine ? (
          <Rise i={1} style={{ marginTop: 18 * u }}>
            <View style={{ backgroundColor: "#fffdf8", borderRadius: 18 * u, padding: 16 * u }}>
              {mine.photo ? (
                <View style={{ height: 150 * u, borderRadius: 10 * u, overflow: "hidden", marginBottom: 12 * u }}>
                  <PhotoImage photoRef={mine.photo} style={StyleSheet.absoluteFill} priority="high" />
                </View>
              ) : null}
              <T u={u} size={17} weight="700" color={palette.ink900} lines={mine.photo ? 4 : 8}>
                {(mine.mood ? `${mine.mood} ` : "") + mine.content}
              </T>
            </View>
          </Rise>
        ) : (
          <Rise i={1} style={{ marginTop: 18 * u }}>
            <View style={[styles.panel, { padding: 16 * u, borderRadius: 18 * u }]}>
              <T u={u} size={16} weight="700">
                {tr("review.notWrittenYet")}
              </T>
            </View>
          </Rise>
        )}
        {others.length ? (
          <View style={{ marginTop: 18 * u, gap: 10 * u }}>
            {others.slice(0, mine?.photo ? 1 : 2).map((o, i) => {
              const p = getProfile(s, o.userId);
              return (
                <Rise key={o.id} i={2 + i}>
                  <View style={[styles.panel, styles.row, { padding: 12 * u, borderRadius: 16 * u, gap: 10 * u, alignItems: "flex-start" }]}>
                    <Avatar profile={p} size={34 * u} />
                    <View style={{ flex: 1 }}>
                      <T u={u} size={13} weight="800" color="rgba(255,255,255,0.8)">
                        {p?.displayName ?? tr("common.buddy")}
                      </T>
                      <T u={u} size={14} weight="600" lines={3}>
                        {(o.mood ? `${o.mood} ` : "") + o.content}
                      </T>
                    </View>
                  </View>
                </Rise>
              );
            })}
          </View>
        ) : null}
        <View style={{ flex: 1, justifyContent: "flex-end", alignItems: "center", paddingBottom: 40 * u }}>
          <Rise i={5} style={{ alignItems: "center" }}>
            <Seal u={u} mood="wave" size={90} />
            <T u={u} size={18} weight="900" align="center" style={{ marginTop: 8 * u }}>
              {tr("review.thanksForWalking")}
            </T>
          </Rise>
        </View>
        <Brand u={u} />
      </View>
    ),
  });
  return cards;
}

function Pill({ u, text }: { u: number; text: string }) {
  return (
    <View style={{ paddingHorizontal: 12 * u, height: 30 * u, borderRadius: 15 * u, backgroundColor: "rgba(255,255,255,0.18)", justifyContent: "center" }}>
      <T u={u} size={13} weight="800">
        {text}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center" },
  panel: { backgroundColor: "rgba(255,255,255,0.14)" },
  formTop: { height: 48, flexDirection: "row", alignItems: "center", paddingHorizontal: 12 },
  iconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  starters: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  starter: { paddingHorizontal: 12, height: 32, borderRadius: radii.pill, justifyContent: "center" },
  input: { minHeight: 140, marginTop: 12, borderRadius: radii.card, borderWidth: 1, padding: 14, fontSize: 16, lineHeight: 23, textAlignVertical: "top" },
  moods: { flexDirection: "row", gap: 10, marginTop: 10 },
  mood: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", borderWidth: 2 },
  addPhoto: { marginTop: 10, height: 88, borderRadius: radii.card, borderWidth: 1.5, borderStyle: "dashed", alignItems: "center", justifyContent: "center", gap: 4 },
  photoWrap: { marginTop: 10, width: 140, height: 140 },
  photo: { width: 140, height: 140, borderRadius: radii.md },
  photoX: { position: "absolute", top: 6, right: 6, width: 28, height: 28, borderRadius: 14, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" },
});
