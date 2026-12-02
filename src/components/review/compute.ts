/**
 * 每週回顧與小測驗的畫面用計算（只組合 selectors，不改 lib）。
 */
import { addDays, todayKey } from "@/lib/dates";
import { dayStatus, journeyWeeks, quizQuestionsOf, quizScore, roomQuizzes, weekOf, weekReview, type QuizScore, type WeekReview } from "@/lib/selectors";
import type { DateKey, ID, PrototypeState, Quiz } from "@/lib/types";

export type ReviewDayKind = "done" | "active" | "rest" | "empty" | "pending" | "none";

/** 一週 7 天（週一～週日）我每天的狀態 */
export function myWeekDots(s: PrototypeState, roomId: ID, review: WeekReview, userId: ID = s.currentUserId): { date: DateKey; kind: ReviewDayKind }[] {
  const today = todayKey();
  const inJourney = new Set(review.days);
  return weekOf(review.weekStart).map((date) => {
    if (!inJourney.has(date)) return { date, kind: "none" as const };
    const st = dayStatus(s, roomId, userId, date);
    let kind: ReviewDayKind;
    if (st.doneCount > 0) kind = "done";
    else if (st.anyActivity) kind = "active";
    else if (st.resting) kind = "rest";
    else if (date === today) kind = "pending";
    else kind = "empty";
    return { date, kind };
  });
}

/** 週次清單（新到舊）與目前選的週（週一） */
export function resolveWeek(s: PrototypeState, roomId: ID, param: string | null): { weeks: DateKey[]; week: DateKey | null } {
  const weeks = journeyWeeks(s, roomId);
  if (!weeks.length) return { weeks, week: null };
  if (param && /^\d{4}-\d{2}-\d{2}$/.test(param)) {
    const monday = weekOf(param)[0];
    if (weeks.includes(monday)) return { weeks, week: monday };
  }
  return { weeks, week: weeks[0] };
}

/**
 * 第幾週：依日曆週（週一～週日）由舊到新編號。
 * 不用 weekReview.weekNo，因為旅程不是從週一開始時，頭兩個日曆週會都叫「第 1 週」。
 */
export function weekNumber(weeks: DateKey[], week: DateKey): number {
  const i = weeks.indexOf(week);
  return i < 0 ? 1 : weeks.length - i;
}

/** 上一週的回顧（不在旅程裡就是 null） */
export function previousReview(s: PrototypeState, roomId: ID, review: WeekReview): WeekReview | null {
  const prev = addDays(review.weekStart, -7);
  if (!journeyWeeks(s, roomId).includes(prev)) return null;
  return weekReview(s, roomId, prev);
}

/** 用數字寫一句溫暖的總結 */
export function summarySentence(review: WeekReview, prev: WeekReview | null): string {
  const current = review.days.includes(todayKey());
  if (!review.days.length) return "這週旅程還沒開始，準備好就出發吧。";
  const { myDoneDays: done, myActiveDays: active } = review;
  if (done === 0 && active === 0) {
    return current ? "這週還沒出航，沒關係，今天就是很好的開始。" : "這週休息了一下，下週再一起出發。";
  }
  if (done === 0) return `這週你有 ${active} 天動起來了，每一步都算數。`;
  let s = `這週你出航 ${done} 天`;
  if (done === review.days.length && review.days.length >= 3) s += "，一天都沒漏";
  else if (prev && prev.days.length) {
    const diff = done - prev.myDoneDays;
    if (diff > 0) s += `，比上週多 ${diff} 天`;
    else if (diff === 0) s += "，和上週一樣穩";
    else s += current ? "，繼續保持" : "，慢慢來就好";
  }
  return `${s}！`;
}

export function isClosed(quiz: Pick<Quiz, "closesOn">, today: DateKey = todayKey()): boolean {
  return quiz.closesOn !== null && quiz.closesOn < today;
}

/** 「未作答」「已作答 2/3 對」「已作答」 */
export function quizStatusText(score: QuizScore, closed: boolean, mine = false): string {
  if (!score.submitted) return closed ? "已截止" : mine ? "我出的" : "未作答";
  if (score.choiceTotal > 0) return `已作答 ${score.correct}/${score.choiceTotal} 對`;
  return "已作答";
}

/** 房間裡等我作答的小測驗：別人出的、還沒作答、還沒截止 */
export function pendingQuizzes(s: PrototypeState, roomId: ID, userId: ID = s.currentUserId) {
  return roomQuizzes(s, roomId).filter(
    (q) => q.createdBy !== userId && !isClosed(q) && !quizScore(s, q.id, userId).submitted && quizQuestionsOf(s, q.id).length > 0,
  );
}
