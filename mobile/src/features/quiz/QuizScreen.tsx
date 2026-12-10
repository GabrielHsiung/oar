/**
 * 小測驗／反思題 `/room/[roomId]/quiz/[quizId]`（原生 push；網頁 /r/[roomId]/quiz/[quizId] 的原生版）：
 * - 還沒作答且沒截止：一題一頁（進度條、選擇題大選項＋selection 觸感、反思題寫一段話、上一題／下一題／交出）。
 *   換題是左右滑入（FadeIn／Out＋位移 16pt）；交出前的草稿留在記憶體，返回不會不見（同一次打開內）。
 * - 交出後／已截止：分數圓環（答對幾題，CountUp）＋全對撒彩帶＋逐題回顧（我的答案、正確答案、反思題大家怎麼說）。
 *   正確答案由伺服器在作答後才給（RLS）：還沒讀回來時顯示「正確答案整理中」。
 * - 房主：多一個「全員結果」分段（誰交了、每題選項分布、反思題大家寫什麼）＋刪除（ConfirmSheet）。
 * 用 core 的 quizQuestionsOf／quizScore／quizResults／answersFor；寫入用 actions.submitQuiz／deleteQuiz。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { router, type Href } from "expo-router";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Animated, { FadeIn, FadeInLeft, FadeInRight, FadeOut, LinearTransition, useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, ArrowRight, Clock, MessageCircleHeart, Send, Trash2 } from "lucide-react-native";
import { formatDateShort, todayKey } from "@paipai/core/dates";
import { answersFor, getProfile, getRoom, isAdmin, quizQuestionsOf, quizResults, quizScore, type QuizScore } from "@paipai/core/selectors";
import type { ID, Profile, PrototypeState, Quiz, QuizQuestion } from "@paipai/core/types";
import { selectState, useActions, useData } from "@/data/store";
import { ConfirmSheet } from "@/features/room/ConfirmSheet";
import { Field } from "@/features/room/form";
import { Confetti, CountUp } from "@/features/room/motion";
import { SegmentedTabs } from "@/features/room/SegmentedTabs";
import { haptics } from "@/lib/haptics";
import { palette, radii, space, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { Avatar } from "@/ui/Avatar";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { PAGE_HEADER_H, PageHeader } from "@/ui/PageHeader";
import { Screen } from "@/ui/Screen";
import { Skeleton } from "@/ui/Skeleton";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { AnswerThread, Bar, Card, ChoiceRow, LETTERS, Pill, RightWrong, Ring } from "./parts";
import { useT } from "@/i18n";

type Tab = "mine" | "all";
export const isClosed = (q: Pick<Quiz, "closesOn">) => q.closesOn !== null && q.closesOn < todayKey();

export function QuizScreen({ roomId, quizId }: { roomId: string; quizId: string }) {
  const { tr } = useT();
  const state = useData(selectState);
  const insets = useSafeAreaInsets();
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });
  const back = `/room/${roomId}`;
  const quiz = state?.quizzes.find((q) => q.id === quizId && q.roomId === roomId);
  const [party, setParty] = useState(0);
  const onParty = useCallback(() => setParty((n) => n + 1), []);

  return (
    <Screen edges={[]}>
      <KeyboardAwareScrollView
        onScroll={onScroll as never}
        scrollEventThrottle={16}
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + PAGE_HEADER_H, paddingBottom: insets.bottom + 40, paddingHorizontal: space.md }}
      >
        {!state ? <QuizSkeleton /> : !quiz || !getRoom(state, roomId) ? <Missing back={back} /> : <QuizBody state={state} quiz={quiz} roomId={roomId} onParty={onParty} />}
      </KeyboardAwareScrollView>
      <PageHeader title={quiz?.title ?? tr("quiz.quiz")} y={y} fallback={back} threshold={56} />
      {party > 0 && <Confetti key={party} />}
    </Screen>
  );
}

function QuizSkeleton() {
  const { tr } = useT();
  return (
    <View style={{ gap: 14 }} accessibilityLabel={tr("common.loading")}>
      <Skeleton width="70%" height={28} />
      <Skeleton width="100%" height={92} radius={radii.card} />
      <Skeleton width="100%" height={260} radius={radii.card} />
    </View>
  );
}

function Missing({ back }: { back: string }) {
  const { tr } = useT();
  return (
    <Animated.View entering={FadeIn.duration(dur.slow)} style={styles.missing}>
      <Mascot mood="sleepy" size={112} />
      <Text variant="headline" style={{ marginTop: 14 }}>
        {tr("quiz.couldntFindThisQuiz")}
      </Text>
      <Text variant="callout" color="textMuted" style={{ marginTop: 4 }}>
        {tr("quiz.theOwnerMayHaveDeleted")}
      </Text>
      <Button title={tr("quiz.backToRoom")} variant="secondary" onPress={() => router.replace(back as Href)} style={{ marginTop: 20, alignSelf: "stretch" }} />
    </Animated.View>
  );
}

function QuizBody({ state, quiz, roomId, onParty }: { state: PrototypeState; quiz: Quiz; roomId: string; onParty: () => void }) {
  const { tr } = useT();
  const actions = useActions();
  const toast = useToast();
  const me = state.currentUserId;
  const admin = isAdmin(state, roomId);
  const questions = useMemo(() => quizQuestionsOf(state, quiz.id), [state, quiz.id]);
  const score = quizScore(state, quiz.id);
  const closed = isClosed(quiz);
  const answering = !score.submitted && !closed;
  const hasChoice = questions.some((q) => q.kind === "choice");
  const by = getProfile(state, quiz.createdBy)?.displayName ?? tr("quiz.owner");
  const profiles = useMemo(() => new Map(state.profiles.map((p) => [p.id, p])), [state.profiles]);
  // 房主打開自己出的題目：先看全員結果
  const [tab, setTab] = useState<Tab>(() => (admin && quiz.createdBy === me ? "all" : "mine"));
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const celebrated = useRef(false);
  const allRight = score.submitted && score.choiceTotal > 0 && score.correct === score.choiceTotal;

  // 交出後全對就撒彩帶（正確答案在重新讀取後才出現，所以等分數更新）
  useEffect(() => {
    if (justSubmitted && allRight && !celebrated.current) {
      celebrated.current = true;
      haptics.success();
      setTimeout(haptics.heavy, 300);
      onParty();
    }
  }, [justSubmitted, allRight, onParty]);

  const submit = (answers: { questionId: ID; choice?: number | null; text?: string }[]) => {
    const r = actions.submitQuiz(quiz.id, answers);
    if (!r.ok) {
      haptics.warning();
      toast(r.error);
      return;
    }
    haptics.success();
    setJustSubmitted(true);
    toast(tr("quiz.submittedSeeHowEveryoneAnswered"));
  };

  const remove = () => {
    setConfirm(false);
    const r = actions.deleteQuiz(quiz.id);
    if (!r.ok) {
      haptics.warning();
      toast(r.error);
      return;
    }
    toast(tr("quiz.deleted"));
    router.back();
  };

  const totalAnswers = quizResults(state, quiz.id).reduce((a, r) => a + r.score.answered, 0);

  return (
    <View>
      <Text variant="title" accessibilityRole="header" style={{ paddingHorizontal: 4 }}>
        {quiz.title}
      </Text>
      <Card style={{ marginTop: 12, flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
        <View style={[styles.icon, { backgroundColor: hasChoice ? palette.sea50 : palette.coral100 }]}>
          <Text style={{ fontSize: 22 }}>{hasChoice ? "📝" : "💭"}</Text>
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <Text variant="caption" color="textMuted">
            {tr("quiz.byQuestions", { by, count: questions.length })}</Text>
          {!!quiz.description && <Text variant="callout">{quiz.description}</Text>}
          <View style={styles.pills}>
            {closed ? <Pill text={tr("quiz.closed")} tone="coral" /> : quiz.closesOn ? <Pill text={tr("quiz.due", { dateShort: formatDateShort(quiz.closesOn) })} tone="sun" /> : null}
            {score.submitted && <Pill text={tr("quiz.answered")} tone="leaf" />}
          </View>
        </View>
      </Card>

      {admin && (
        <SegmentedTabs<Tab>
          style={{ marginTop: 16 }}
          value={tab}
          onChange={setTab}
          tabs={[
            { key: "mine", label: answering ? tr("quiz.answer") : tr("quiz.myResults") },
            { key: "all", label: tr("quiz.everyonesResults") },
          ]}
        />
      )}

      <View style={{ marginTop: 16 }}>
        {admin && tab === "all" ? (
          <Animated.View key="all" entering={FadeIn.duration(dur.fast)}>
            <AdminResults state={state} quiz={quiz} questions={questions} me={me} profiles={profiles} />
            <Button title={tr("quiz.deleteThisQuiz")} variant="danger" icon={<Trash2 size={18} color="#fff" />} onPress={() => setConfirm(true)} style={{ marginTop: 22 }} />
          </Animated.View>
        ) : answering ? (
          questions.length ? (
            <Runner questions={questions} onSubmit={submit} />
          ) : (
            <Card>
              <Text variant="callout" color="textMuted" align="center">
                {tr("quiz.thisQuizHasNoQuestions")}
              </Text>
            </Card>
          )
        ) : (
          <Animated.View key="result" entering={FadeIn.duration(dur.base)} style={{ gap: 14 }}>
            {closed && !score.submitted ? (
              <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Mascot mood="sleepy" size={56} />
                <Text variant="callout" style={{ flex: 1 }}>
                  {tr("quiz.thisOnesClosedThatsOkay")}
                </Text>
              </Card>
            ) : (
              <ScoreHero score={score} />
            )}
            <QuestionReview state={state} questions={questions} me={me} profiles={profiles} />
            <Button title={tr("quiz.backToRoom")} variant="secondary" onPress={() => (router.canGoBack() ? router.back() : router.replace(`/room/${roomId}` as Href))} />
          </Animated.View>
        )}
      </View>

      <ConfirmSheet
        open={confirm}
        title={tr("quiz.deleteThisQuiz2")}
        body={tr("quiz.andAllAnswersWillBe", { title: quiz.title, totalAnswers })}
        confirm={tr("common.delete")}
        danger
        onConfirm={remove}
        onClose={() => setConfirm(false)}
      />
    </View>
  );
}

/* ───────── 作答 ───────── */

function Runner({ questions, onSubmit }: { questions: QuizQuestion[]; onSubmit: (a: { questionId: ID; choice?: number | null; text?: string }[]) => void }) {
  const { tr } = useT();
  const { c } = useTheme();
  const [idx, setIdx] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [choices, setChoices] = useState<Record<ID, number>>({});
  const [texts, setTexts] = useState<Record<ID, string>>({});
  const [busy, setBusy] = useState(false);
  const q = questions[idx];
  if (!q) return null;
  const last = idx === questions.length - 1;
  const choice = q.kind === "choice";
  const picked = choices[q.id];
  const text = texts[q.id] ?? "";
  const canNext = choice ? picked !== undefined : true;

  const go = (d: 1 | -1) => {
    haptics.light();
    setDir(d);
    setIdx((i) => i + d);
  };
  const submit = () => {
    if (busy) return;
    setBusy(true);
    onSubmit(questions.map((x) => (x.kind === "choice" ? { questionId: x.id, choice: choices[x.id] ?? null } : { questionId: x.id, text: (texts[x.id] ?? "").trim() })));
    setBusy(false);
  };

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.progress}>
        <View style={{ flex: 1 }}>
          <Bar ratio={(idx + 1) / questions.length} color={palette.sea500} height={8} />
        </View>
        <Text variant="caption" color="textMuted" tabular style={{ fontWeight: "700" }} accessibilityLabel={tr("quiz.questionOf", { v: idx + 1, count: questions.length })}>
          {idx + 1} / {questions.length}
        </Text>
      </View>

      <Animated.View key={q.id} entering={(dir > 0 ? FadeInRight : FadeInLeft).duration(dur.base)} exiting={FadeOut.duration(dur.instant)} layout={LinearTransition.duration(dur.base)}>
        <Card style={{ gap: 14 }}>
          <Text variant="micro" color="textMuted">
            {choice ? tr("quiz.multipleChoice2") : tr("quiz.reflectionNoRightOrWrong")}
          </Text>
          <Text variant="headline" style={{ fontSize: 19, lineHeight: 26 }}>
            {q.prompt}
          </Text>
          {choice ? (
            <View style={{ gap: 10 }} accessibilityRole="radiogroup" accessibilityLabel={q.prompt}>
              {q.options.map((o, i) => (
                <ChoiceRow key={i} index={i} text={o} on={picked === i} onPress={() => setChoices((s) => ({ ...s, [q.id]: i }))} />
              ))}
            </View>
          ) : (
            <Field
              multiline
              value={text}
              onChangeText={(v) => setTexts((s) => ({ ...s, [q.id]: v }))}
              maxLength={1000}
              counter={text.length}
              placeholder={tr("quiz.writeYourThoughtsBuddiesCan")}
              accessibilityLabel={q.prompt}
              style={{ minHeight: 140 }}
            />
          )}
        </Card>
      </Animated.View>

      <View style={[styles.nav, !choice && { marginTop: 6 }]}>
        {idx > 0 && <Button title={tr("quiz.previous")} variant="secondary" icon={<ArrowLeft size={18} color={c.text} />} onPress={() => go(-1)} style={{ width: 120 }} />}
        {last ? (
          <Button title={tr("quiz.submit")} icon={<Send size={18} color="#fff" />} onPress={submit} disabled={!canNext} busy={busy} style={{ flex: 1 }} />
        ) : (
          <Button title={!choice && !text.trim() ? tr("quiz.skipForNow") : tr("quiz.next")} icon={<ArrowRight size={18} color="#fff" />} onPress={() => go(1)} disabled={!canNext} style={{ flex: 1 }} />
        )}
      </View>
      {choice && !canNext && (
        <Text variant="caption" color="textMuted" align="center">
          {tr("quiz.pickAnAnswerToContinue")}
        </Text>
      )}
    </View>
  );
}

/* ───────── 結果 ───────── */

function ScoreHero({ score }: { score: QuizScore }) {
  const { tr } = useT();
  const has = score.choiceTotal > 0;
  const all = has && score.correct === score.choiceTotal;
  const ratio = has ? score.correct / score.choiceTotal : 1;
  const msg = !has ? tr("quiz.thanksForSharing") : all ? tr("quiz.allCorrectAmazing") : score.correct >= score.choiceTotal / 2 ? tr("quiz.niceSeeWhichOnesAre") : tr("quiz.letsFillInTheGaps");
  return (
    <Card style={{ alignItems: "center", paddingVertical: 26 }}>
      <Ring ratio={ratio} color={all || !has ? palette.leaf500 : palette.sea500}>
        {has ? (
          <View style={{ flexDirection: "row", alignItems: "baseline" }} accessible accessibilityLabel={tr("quiz.ofCorrect", { correct: score.correct, choiceTotal: score.choiceTotal })}>
            <CountUp value={score.correct} style={{ fontSize: 38, lineHeight: 44 }} />
            <Text variant="headline" color="textMuted">
              /{score.choiceTotal}
            </Text>
          </View>
        ) : (
          <Mascot mood="clap" size={76} />
        )}
      </Ring>
      {has && (
        <Text variant="caption" color="textMuted" style={{ marginTop: 8, fontWeight: "700" }}>
          {tr("quiz.correctAnswers")}
        </Text>
      )}
      <Text variant="headline" align="center" style={{ marginTop: 8 }}>
        {msg}
      </Text>
    </Card>
  );
}

function QuestionReview({ state, questions, me, profiles }: { state: PrototypeState; questions: QuizQuestion[]; me: ID; profiles: Map<ID, Profile> }) {
  const { tr } = useT();
  const { c } = useTheme();
  return (
    <View style={{ gap: 12 }}>
      {questions.map((q, n) => {
        const all = answersFor(state, q.id);
        const mine = all.find((a) => a.userId === me);
        if (q.kind === "choice") {
          const known = q.correctIndex !== null;
          const right = known && mine?.choice === q.correctIndex;
          return (
            <Card key={q.id} style={{ gap: 12 }}>
              <View style={styles.qHead}>
                <Text variant="caption" color="textMuted" style={{ fontWeight: "800" }}>
                  Q{n + 1}
                </Text>
                <Text variant="bodyStrong" style={{ flex: 1 }}>
                  {q.prompt}
                </Text>
                {mine && known && <RightWrong right={right} />}
              </View>
              <View style={{ gap: 6 }}>
                {q.options.map((o, i) => {
                  const isMine = mine?.choice === i;
                  const isCorrect = known && q.correctIndex === i;
                  return (
                    <View key={i} style={[styles.opt, { backgroundColor: isCorrect ? palette.leaf100 : isMine ? palette.coral100 : c.surfaceMuted }]}>
                      <Text variant="caption" color="textMuted" style={{ width: 16, fontWeight: "800" }}>
                        {LETTERS[i]}
                      </Text>
                      <Text variant="callout" style={{ flex: 1 }}>
                        {o}
                      </Text>
                      {isMine && (
                        <Text variant="micro" color="textMuted">
                          {tr("quiz.myAnswer")}
                        </Text>
                      )}
                      {isCorrect && <Text style={{ color: palette.leaf600, fontWeight: "800" }}>✓</Text>}
                    </View>
                  );
                })}
              </View>
              {!known && (
                <View style={styles.note}>
                  <Clock size={14} color={c.textMuted} />
                  <Text variant="caption" color="textMuted">
                    {mine ? tr("quiz.correctAnswersAreBeingTallied") : tr("quiz.answerFirstToSeeThe")}
                  </Text>
                </View>
              )}
            </Card>
          );
        }
        const others = all.filter((a) => a.userId !== me);
        return (
          <Card key={q.id} style={{ gap: 12 }}>
            <View style={styles.qHead}>
              <Text variant="caption" color="textMuted" style={{ fontWeight: "800" }}>
                Q{n + 1}
              </Text>
              <Text variant="bodyStrong" style={{ flex: 1 }}>
                {q.prompt}
              </Text>
              <MessageCircleHeart size={20} color={palette.coral400} />
            </View>
            {mine ? <AnswerThread answers={[mine]} profiles={profiles} me={me} /> : <Text variant="caption" color="textMuted">{tr("quiz.youSkippedThisOne")}</Text>}
            <View style={[styles.others, { borderTopColor: c.line }]}>
              <Text variant="caption" color="textMuted" style={{ fontWeight: "700", marginBottom: 8 }}>
                {tr("quiz.whatBuddiesSaid", { count: others.length })}
              </Text>
              <AnswerThread answers={others} profiles={profiles} me={me} />
            </View>
          </Card>
        );
      })}
    </View>
  );
}

function AdminResults({ state, quiz, questions, me, profiles }: { state: PrototypeState; quiz: Quiz; questions: QuizQuestion[]; me: ID; profiles: Map<ID, Profile> }) {
  const { tr } = useT();
  const { c } = useTheme();
  const results = quizResults(state, quiz.id);
  const done = results.filter((r) => r.score.submitted).length;
  return (
    <View style={{ gap: 12 }}>
      <Card style={{ gap: 12 }}>
        <Text variant="bodyStrong">
          {tr("quiz.buddiesAnswered", { done, count: results.length })}</Text>
        <Bar ratio={results.length ? done / results.length : 0} color={palette.sea500} />
        <View style={{ gap: 10, marginTop: 2 }}>
          {results.map(({ member, score }) => (
            <View key={member.userId} style={styles.member}>
              <Avatar profile={member.profile} size={34} />
              <Text variant="callout" numberOfLines={1} style={{ flex: 1 }}>
                {member.profile.displayName}
                {member.userId === me ? tr("quiz.me") : ""}
              </Text>
              {score.submitted ? <Pill text={score.choiceTotal > 0 ? tr("quiz.correct", { correct: score.correct, choiceTotal: score.choiceTotal }) : tr("quiz.submitted")} tone="leaf" /> : <Pill text={tr("quiz.notAnsweredYet")} tone="sand" />}
            </View>
          ))}
        </View>
      </Card>

      <Text variant="section" style={{ marginTop: 8, paddingHorizontal: 4 }}>
        {tr("quiz.resultsByQuestion")}
      </Text>
      {questions.map((q, n) => {
        const answers = answersFor(state, q.id);
        if (q.kind === "text")
          return (
            <Card key={q.id} style={{ gap: 12 }}>
              <Text variant="bodyStrong">
                <Text variant="caption" color="textMuted" style={{ fontWeight: "800" }}>
                  Q{n + 1}{" "}
                </Text>
                {q.prompt}
              </Text>
              <AnswerThread answers={answers} profiles={profiles} me={me} />
            </Card>
          );
        const counts = q.options.map((_, i) => answers.filter((a) => a.choice === i).length);
        const total = Math.max(1, answers.length);
        return (
          <Card key={q.id} style={{ gap: 12 }}>
            <Text variant="bodyStrong">
              <Text variant="caption" color="textMuted" style={{ fontWeight: "800" }}>
                Q{n + 1}{" "}
              </Text>
              {q.prompt}
            </Text>
            {q.options.map((o, i) => {
              const correct = q.correctIndex === i;
              return (
                <View key={i} style={{ gap: 4 }} accessible accessibilityLabel={tr("quiz.people", { o, v: counts[i], v2: correct ? tr("quiz.correctAnswer") : "" })}>
                  <View style={styles.distRow}>
                    <Text variant="caption" color="textMuted" style={{ width: 16, fontWeight: "800" }}>
                      {LETTERS[i]}
                    </Text>
                    <Text variant="callout" numberOfLines={1} style={{ flex: 1, color: correct ? palette.leaf600 : c.text, fontWeight: correct ? "700" : "400" }}>
                      {o}
                      {correct ? "  ✓" : ""}
                    </Text>
                    <Text variant="caption" color="textMuted" tabular>
                      {tr("quiz.people2", { v: counts[i] })}</Text>
                  </View>
                  <View style={{ marginLeft: 24 }}>
                    <Bar ratio={counts[i] / total} color={correct ? palette.leaf500 : palette.sand300} height={6} />
                  </View>
                </View>
              );
            })}
          </Card>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  missing: { alignItems: "center", paddingTop: 60, paddingHorizontal: space.xl },
  icon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  progress: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 4 },
  nav: { flexDirection: "row", gap: 10 },
  qHead: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  opt: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: radii.md },
  note: { flexDirection: "row", alignItems: "center", gap: 6 },
  others: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12 },
  member: { flexDirection: "row", alignItems: "center", gap: 12 },
  distRow: { flexDirection: "row", alignItems: "center", gap: 8 },
});
