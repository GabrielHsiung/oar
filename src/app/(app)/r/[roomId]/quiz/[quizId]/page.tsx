"use client";

import { CalendarX2, ClipboardCheck, PenLine } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { QuizAdmin } from "@/components/quiz/QuizAdmin";
import { QuestionReview, ScoreHero } from "@/components/quiz/QuizResult";
import { QuizRunner, type DraftAnswer } from "@/components/quiz/QuizRunner";
import { isClosed } from "@/components/review/compute";
import { AppBar, Card, IconTile, Pill } from "@/components/ui/App";
import { Button } from "@/components/ui/Button";
import { EmptyState, Page, PrototypeBadge } from "@/components/ui/Layout";
import { Segmented } from "@/components/ui/Segmented";
import { useToast } from "@/components/ui/Toast";
import { celebrate } from "@/lib/celebrate";
import { formatDateShort } from "@/lib/dates";
import { getProfile, getRoom, isAdmin, quizQuestionsOf, quizScore } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";

type Tab = "mine" | "all";

/** 作答／結果；房主多一個「全員結果」分頁 */
export default function QuizPage() {
  const { roomId, quizId } = useParams<{ roomId: string; quizId: string }>();
  const { state, actions } = usePrototype();
  const toast = useToast();
  const router = useRouter();
  // 房主打開自己出的題目，先看全員結果
  const [tab, setTab] = useState<Tab>(() => {
    const q = state.quizzes.find((x) => x.id === quizId);
    return q && q.createdBy === state.currentUserId && isAdmin(state, roomId) ? "all" : "mine";
  });
  const [submitting, setSubmitting] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const celebrated = useRef(false);

  const quiz = state.quizzes.find((q) => q.id === quizId && q.roomId === roomId);
  const score = quizScore(state, quizId);
  const allRight = score.submitted && score.choiceTotal > 0 && score.correct === score.choiceTotal;

  // 交出後全對就放煙火（正式模式答案會在重新讀取後才出現，所以等分數更新）
  useEffect(() => {
    if (justSubmitted && allRight && !celebrated.current) {
      celebrated.current = true;
      celebrate("small", "全部答對！");
    }
  }, [justSubmitted, allRight]);

  const room = getRoom(state, roomId);
  const back = `/r/${roomId}/review`;
  if (!room || deleting) return null;

  if (!quiz) {
    return (
      <Page>
        <AppBar backHref={back} title="小測驗" large={false} />
        <EmptyState icon={<ClipboardCheck size={36} />} title="找不到這份題目" body="可能已經被房主刪除了。" action={<Button href={back}>回到每週回顧</Button>} />
      </Page>
    );
  }

  const me = state.currentUserId;
  const admin = isAdmin(state, roomId);
  const questions = quizQuestionsOf(state, quizId);
  const closed = isClosed(quiz);
  const hasChoice = questions.some((q) => q.kind === "choice");
  const by = getProfile(state, quiz.createdBy)?.displayName ?? "房主";
  const answering = !score.submitted && !closed;

  const submit = (answers: DraftAnswer[]) => {
    setSubmitting(true);
    const r = actions.submitQuiz(quizId, answers);
    setSubmitting(false);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    setJustSubmitted(true);
    toast("交出了！看看大家怎麼答", "success");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = () => {
    const r = actions.deleteQuiz(quizId);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    setDeleting(true);
    toast("已刪除", "success");
    router.replace(back);
  };

  return (
    <Page>
      <AppBar backHref={back} title={quiz.title} subtitle={room.name} large={false} actions={<PrototypeBadge />} />

      <Card className="flex items-start gap-3">
        <IconTile icon={hasChoice ? ClipboardCheck : PenLine} tone={hasChoice ? "sea" : "coral"} />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-ink-500">
            {by} 出題 · {questions.length} 題
          </p>
          {quiz.description && <p className="mt-0.5 text-[15px] leading-relaxed text-ink-700">{quiz.description}</p>}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {closed ? (
              <Pill tone="coral" icon={CalendarX2}>
                已截止
              </Pill>
            ) : (
              quiz.closesOn && <Pill tone="sun">{formatDateShort(quiz.closesOn)} 截止</Pill>
            )}
            {score.submitted && <Pill tone="leaf">已作答</Pill>}
          </div>
        </div>
      </Card>

      {admin && (
        <Segmented<Tab>
          className="mt-4"
          label="檢視"
          value={tab}
          onChange={setTab}
          options={[
            { value: "mine", label: answering ? "作答" : "我的結果" },
            { value: "all", label: "全員結果" },
          ]}
        />
      )}

      <div className="mt-4">
        {admin && tab === "all" ? (
          <QuizAdmin s={state} quiz={quiz} questions={questions} me={me} onDelete={remove} />
        ) : answering ? (
          questions.length ? (
            <QuizRunner questions={questions} submitting={submitting} onSubmit={submit} />
          ) : (
            <EmptyState title="這份還沒有題目" />
          )
        ) : (
          <div className="space-y-4">
            {closed && !score.submitted ? (
              <Card className="flex items-center gap-3">
                <IconTile icon={CalendarX2} tone="sand" />
                <p className="flex-1 text-[15px] leading-relaxed text-ink-700">這份已經截止了，沒關係，看看大家的回答也很好。</p>
              </Card>
            ) : (
              <ScoreHero score={score} submitted={score.submitted} />
            )}
            <QuestionReview s={state} questions={questions} me={me} showOthers />
            <Button block variant="secondary" size="lg" href={back}>
              回到每週回顧
            </Button>
          </div>
        )}
      </div>
    </Page>
  );
}
