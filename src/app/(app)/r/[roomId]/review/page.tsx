"use client";

import { CalendarHeart, Camera, Plus, Sparkles } from "lucide-react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { pendingQuizzes, previousReview, resolveWeek, summarySentence, myWeekDots, weekNumber } from "@/components/review/compute";
import { MyWeek } from "@/components/review/MyWeek";
import { QuizList } from "@/components/review/QuizList";
import { TeamWeek } from "@/components/review/TeamWeek";
import { SharedGain, WeekHighlights, WeekPhotos } from "@/components/review/WeekMoments";
import { WeekSwitcher } from "@/components/review/WeekSwitcher";
import { AppBar, Card, IconTile, SectionTitle } from "@/components/ui/App";
import { Button } from "@/components/ui/Button";
import { EmptyState, Page, PrototypeBadge } from "@/components/ui/Layout";
import { addDays, formatDateShort, todayKey } from "@/lib/dates";
import { getRoom, isAdmin, roomStreak, weekOf, weekReview } from "@/lib/selectors";
import { todayCounted } from "@/lib/streak-celebrate";
import { usePrototype } from "@/lib/store/prototype-store";

export default function ReviewPage() {
  return (
    <Suspense fallback={null}>
      <Review />
    </Suspense>
  );
}

/** 每週回顧：我的一週、夥伴、共同進度、照片、心得精選、小測驗／反思 */
function Review() {
  const { roomId } = useParams<{ roomId: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const { state } = usePrototype();
  const room = getRoom(state, roomId);
  if (!room) return null;

  const me = state.currentUserId;
  const admin = isAdmin(state, roomId);
  const { weeks, week } = resolveWeek(state, roomId, params.get("week"));
  const review = week ? weekReview(state, roomId, week) : null;
  const setWeek = (w: string) => router.replace(w === weeks[0] ? `/r/${roomId}/review` : `/r/${roomId}/review?week=${w}`, { scroll: false });

  const newQuiz = admin ? (
    <Button size="sm" href={`/r/${roomId}/quiz/new`}>
      <Plus size={16} />
      出題
    </Button>
  ) : undefined;

  if (!week || !review) {
    return (
      <Page>
        <AppBar backHref={`/r/${roomId}`} title="每週回顧" subtitle={room.name} large={false} actions={<PrototypeBadge />} />
        <EmptyState icon={<CalendarHeart size={36} />} title="旅程還沒開始" body="出發後，每週會在這裡一起回顧走過的路。" />
        <SectionTitle action={newQuiz}>小測驗／反思</SectionTitle>
        <QuizList s={state} roomId={roomId} admin={admin} />
      </Page>
    );
  }

  const isCurrent = week === weekOf(todayKey())[0];
  const sentence = summarySentence(review, previousReview(state, roomId, review));
  const pending = pendingQuizzes(state, roomId).length;
  const nothing = review.team.every((t) => t.activeDays === 0) && review.photos.length === 0 && review.highlights.length === 0;

  return (
    <Page>
      <AppBar backHref={`/r/${roomId}`} title={`第 ${weekNumber(weeks, week)} 週回顧`} subtitle={room.name} large={false} actions={<PrototypeBadge />} />

      <WeekSwitcher weeks={weeks} value={week} onChange={setWeek} />

      <Card className="mt-3 overflow-hidden bg-sea-500 text-white" i={0}>
        <div className="flex items-start gap-3">
          <IconTile icon={Sparkles} tone="sea" size="md" className="bg-white/20 text-white" />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-medium text-white/80">
              {formatDateShort(review.weekStart)}–{formatDateShort(addDays(review.weekStart, 6))}
              {isCurrent && " · 本週"}
            </p>
            <p className="mt-0.5 text-[18px] leading-snug font-bold">{sentence}</p>
          </div>
        </div>
        {pending > 0 && (
          <a href="#quizzes" className="press mt-3 flex items-center justify-center rounded-2xl bg-white/15 py-2.5 text-[14px] font-semibold">
            有 {pending} 份小測驗等你 →
          </a>
        )}
      </Card>

      <SectionTitle>我的這週</SectionTitle>
      <MyWeek
        review={review}
        dots={myWeekDots(state, roomId, review)}
        streak={roomStreak(state, roomId)}
        streakLit={todayCounted(state, roomId)}
        showStreak={isCurrent}
      />

      {nothing ? (
        <Card className="mt-6">
          <EmptyState icon={<CalendarHeart size={32} />} title="這週還很安靜" body="有人出航、拍照或寫心得後，這裡就會熱鬧起來。" />
        </Card>
      ) : (
        <>
          <SectionTitle>夥伴這週</SectionTitle>
          <TeamWeek review={review} me={me} />

          {room.goalMode !== "none" && review.sharedGain > 0 && (
            <>
              <SectionTitle>共同進度</SectionTitle>
              <SharedGain room={room} gain={review.sharedGain} />
            </>
          )}

          {review.photos.length > 0 && (
            <>
              <SectionTitle action={<span className="text-[13px] text-ink-500">{review.photos.length} 張</span>}>
                <span className="inline-flex items-center gap-1.5">
                  <Camera size={18} className="text-ink-500" aria-hidden />
                  這週的畫面
                </span>
              </SectionTitle>
              <WeekPhotos s={state} photos={review.photos} />
            </>
          )}

          {review.highlights.length > 0 && (
            <>
              <SectionTitle>心得精選</SectionTitle>
              <WeekHighlights s={state} roomId={roomId} entries={review.highlights} />
            </>
          )}
        </>
      )}

      <div id="quizzes" className="scroll-mt-4">
        <SectionTitle action={newQuiz}>小測驗／反思</SectionTitle>
        <QuizList s={state} roomId={roomId} admin={admin} />
      </div>
    </Page>
  );
}
