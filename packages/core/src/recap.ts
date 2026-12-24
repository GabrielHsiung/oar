/**
 * 個人回顧（M4）：「我的一週／一個月」與「這段旅程我的成長」。
 * 純函式、只用使用者自己的紀錄算（沒有 AI、沒有網路）；同一份資料永遠算出同樣的結果。
 * 文字（標題、說明）由畫面組；這裡只給數字、日期、挑好的照片與句子。
 */
import { addDays, diffDays, eachDay, fromDateKey, todayKey } from "./dates";
import { bestStreak, commentsOf, getRoom, getRoomMembers, hiddenUsers, snapFeed, weekOf, type FeedPost } from "./selectors";
import type { DateKey, ID, Profile, PrototypeState, Room, TaskRecord } from "./types";

export type RecapPeriod = "week" | "month";

export interface RecapRange {
  period: RecapPeriod;
  start: DateKey;
  /** 含這天（不會超過今天） */
  end: DateKey;
}

export interface DayValue {
  date: DateKey;
  minutes: number;
  checkIns: number;
}

export interface Quote {
  text: string;
  date: DateKey;
  roomId: ID;
  /** journal＝心得；note＝打卡時寫的一句話 */
  source: "journal" | "note";
}

export interface Cheerer {
  profile: Profile;
  /** 表情＋留言 */
  count: number;
}

export interface PersonalRecap {
  range: RecapRange;
  /** 有紀錄或心得的天數 */
  activeDays: number;
  totalDays: number;
  checkIns: number;
  minutes: number;
  /** 和前一段同樣長的期間比，分鐘多了幾 %（前一段是 0 時 null） */
  minutesChange: number | null;
  days: DayValue[];
  /** 這段期間最長連續有紀錄的天數 */
  longestRun: number;
  /** 現在的 🔥 連續（所有進行中的旅程裡最長的） */
  currentStreak: number;
  photos: FeedPost[];
  photoCount: number;
  topJourney: { room: Room; minutes: number; checkIns: number } | null;
  journeys: number;
  quote: Quote | null;
  cheerers: Cheerer[];
  reactionsReceived: number;
  commentsReceived: number;
  bestDay: DayValue | null;
}

const inRange = (d: DateKey, r: { start: DateKey; end: DateKey }) => d >= r.start && d <= r.end;

/**
 * 期間：week＝這週（週一～今天）；這週才過 1 天、上週有紀錄 → 上週。month＝這個月 1 號～今天；前 3 天 → 上個月。
 * offset＝往前幾段（0＝自動挑、1＝上一段…）。
 */
export function recapRange(s: PrototypeState, period: RecapPeriod, offset = 0, today: DateKey = todayKey(), userId: ID = s.currentUserId): RecapRange {
  const of = (n: number): RecapRange => {
    if (period === "week") {
      const monday = addDays(weekOf(today)[0], -7 * n);
      const sunday = addDays(monday, 6);
      return { period, start: monday, end: sunday > today ? today : sunday };
    }
    const d = fromDateKey(today);
    const first = new Date(d.getFullYear(), d.getMonth() - n, 1);
    const last = new Date(d.getFullYear(), d.getMonth() - n + 1, 0);
    const key = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
    const end = key(last);
    return { period, start: key(first), end: end > today ? today : end };
  };
  if (offset > 0) return of(offset);
  const cur = of(0);
  const elapsed = diffDays(cur.start, today) + 1;
  const early = period === "week" ? elapsed <= 1 : elapsed <= 3;
  if (early) {
    const prev = of(1);
    const mine = s.records.some((r) => r.userId === userId && inRange(r.recordDate, prev));
    if (mine) return prev;
  }
  return cur;
}

function timeTaskIds(s: PrototypeState): Set<ID> {
  return new Set(s.tasks.filter((t) => t.trackingType === "time").map((t) => t.id));
}

function myRecords(s: PrototypeState, userId: ID, range: { start: DateKey; end: DateKey }, roomId?: ID): TaskRecord[] {
  return s.records.filter((r) => r.userId === userId && inRange(r.recordDate, range) && (!roomId || r.roomId === roomId));
}

function series(s: PrototypeState, records: TaskRecord[], start: DateKey, end: DateKey): DayValue[] {
  const time = timeTaskIds(s);
  const byDay = new Map<DateKey, DayValue>();
  for (const d of eachDay(start, end)) byDay.set(d, { date: d, minutes: 0, checkIns: 0 });
  for (const r of records) {
    const v = byDay.get(r.recordDate);
    if (!v) continue;
    v.checkIns++;
    if (time.has(r.taskId)) v.minutes += r.value;
  }
  return [...byDay.values()];
}

function longestRunOf(active: Set<DateKey>, start: DateKey, end: DateKey): number {
  let best = 0;
  let run = 0;
  for (const d of eachDay(start, end)) {
    if (active.has(d)) best = Math.max(best, ++run);
    else run = 0;
  }
  return best;
}

/** 讓照片拼貼好看：大家回應多的優先、每天最多 1 張、最後依時間排（舊→新） */
function pickPhotos(s: PrototypeState, posts: FeedPost[], n: number): FeedPost[] {
  const score = (p: FeedPost) => likesOn(s, p.kind, p.id) + commentsOf(s, p.kind, p.id).length * 2 + (p.caption ? 0.5 : 0);
  const sorted = [...posts].sort((a, b) => score(b) - score(a) || b.createdAt.localeCompare(a.createdAt));
  const days = new Set<DateKey>();
  const out: FeedPost[] = [];
  for (const p of sorted) {
    if (out.length >= n) break;
    if (days.has(p.date)) continue;
    days.add(p.date);
    out.push(p);
  }
  for (const p of sorted) {
    if (out.length >= n) break;
    if (!out.includes(p)) out.push(p);
  }
  return out.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

function likesOn(s: PrototypeState, kind: string, id: ID): number {
  let n = 0;
  for (const l of s.postLikes) if (l.targetKind === kind && l.targetId === id) n++;
  return n;
}

const clean = (t: string) => t.replace(/\s+/g, " ").trim();
/** 夠當成一句話的：6～140 字、不是只有表情或「📷」 */
const quotable = (t: string) => {
  const c = clean(t);
  return c.length >= 6 && c.length <= 140 && /[\p{L}\p{N}]/u.test(c);
};

function quoteCandidates(s: PrototypeState, userId: ID, range: { start: DateKey; end: DateKey }, roomId?: ID): (Quote & { score: number })[] {
  const out: (Quote & { score: number })[] = [];
  for (const j of s.journalEntries) {
    if (j.userId !== userId || !inRange(j.entryDate, range) || (roomId && j.roomId !== roomId) || !quotable(j.content)) continue;
    const len = clean(j.content).length;
    out.push({ text: clean(j.content), date: j.entryDate, roomId: j.roomId, source: "journal", score: 2 + likesOn(s, "journal", j.id) + Math.min(len, 60) / 30 });
  }
  for (const r of myRecords(s, userId, range, roomId)) {
    for (const t of [r.note, r.startNote ?? ""]) {
      if (!quotable(t)) continue;
      out.push({ text: clean(t), date: r.recordDate, roomId: r.roomId, source: "note", score: 1 + likesOn(s, "record", r.id) + Math.min(clean(t).length, 60) / 40 });
    }
  }
  return out;
}

function cheerersOf(s: PrototypeState, userId: ID, range: { start: DateKey; end: DateKey }, roomId?: ID) {
  const mine = new Set<string>();
  for (const r of s.records) if (r.userId === userId && (!roomId || r.roomId === roomId)) mine.add(`record|${r.id}`);
  for (const j of s.journalEntries) if (j.userId === userId && (!roomId || j.roomId === roomId)) mine.add(`journal|${j.id}`);
  const hidden = hiddenUsers(s);
  const counts = new Map<ID, number>();
  let reactions = 0;
  let comments = 0;
  const day = (iso: string) => todayKey(new Date(iso));
  for (const l of s.postLikes) {
    if (l.userId === userId || hidden.has(l.userId) || !mine.has(`${l.targetKind}|${l.targetId}`) || !inRange(day(l.createdAt), range)) continue;
    reactions++;
    counts.set(l.userId, (counts.get(l.userId) ?? 0) + 1);
  }
  for (const c of s.postComments) {
    if (c.userId === userId || hidden.has(c.userId) || !mine.has(`${c.targetKind}|${c.targetId}`) || !inRange(day(c.createdAt), range)) continue;
    comments++;
    counts.set(c.userId, (counts.get(c.userId) ?? 0) + 1);
  }
  const profiles = new Map(s.profiles.map((p) => [p.id, p]));
  const cheerers = [...counts.entries()]
    .map(([id, count]) => ({ profile: profiles.get(id), count }))
    .filter((x): x is Cheerer => !!x.profile)
    .sort((a, b) => b.count - a.count || a.profile.displayName.localeCompare(b.profile.displayName))
    .slice(0, 3);
  return { cheerers, reactions, comments };
}

export function personalRecap(s: PrototypeState, range: RecapRange, userId: ID = s.currentUserId): PersonalRecap {
  const recs = myRecords(s, userId, range);
  const days = series(s, recs, range.start, range.end);
  const active = new Set<DateKey>(recs.map((r) => r.recordDate));
  for (const j of s.journalEntries) if (j.userId === userId && inRange(j.entryDate, range)) active.add(j.entryDate);
  const minutes = days.reduce((a, d) => a + d.minutes, 0);

  const len = diffDays(range.start, range.end) + 1;
  // 和上一段「同樣的那幾天」比（這週一～今天 vs 上週一～上週的今天；這個月 1 號～今天 vs 上個月 1 號起同樣天數）
  const prev = range.period === "week"
    ? { start: addDays(range.start, -7), end: addDays(range.end, -7) }
    : (() => {
        const d = fromDateKey(range.start);
        const first = new Date(d.getFullYear(), d.getMonth() - 1, 1);
        const start = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, "0")}-01`;
        const end = addDays(start, len - 1);
        return { start, end: end >= range.start ? addDays(range.start, -1) : end };
      })();
  const time = timeTaskIds(s);
  const prevMinutes = myRecords(s, userId, prev).reduce((a, r) => a + (time.has(r.taskId) ? r.value : 0), 0);

  const feed = snapFeed(s).filter((p) => p.userId === userId && inRange(p.date, range));

  const perRoom = new Map<ID, { minutes: number; checkIns: number }>();
  for (const r of recs) {
    const cur = perRoom.get(r.roomId) ?? { minutes: 0, checkIns: 0 };
    cur.checkIns++;
    if (time.has(r.taskId)) cur.minutes += r.value;
    perRoom.set(r.roomId, cur);
  }
  let topJourney: PersonalRecap["topJourney"] = null;
  for (const [roomId, v] of perRoom) {
    const room = getRoom(s, roomId);
    if (!room) continue;
    if (!topJourney || v.minutes > topJourney.minutes || (v.minutes === topJourney.minutes && v.checkIns > topJourney.checkIns)) topJourney = { room, ...v };
  }

  const quotes = quoteCandidates(s, userId, range).sort((a, b) => b.score - a.score || b.date.localeCompare(a.date));
  const top = quotes[0];
  const { cheerers, reactions, comments } = cheerersOf(s, userId, range);
  let bestDay: DayValue | null = null;
  for (const d of days) if ((d.minutes > 0 || d.checkIns > 0) && (!bestDay || d.minutes > bestDay.minutes || (d.minutes === bestDay.minutes && d.checkIns > bestDay.checkIns))) bestDay = d;

  return {
    range,
    activeDays: active.size,
    totalDays: len,
    checkIns: recs.length,
    minutes: Math.round(minutes),
    minutesChange: prevMinutes > 0 ? Math.round(((minutes - prevMinutes) / prevMinutes) * 100) : null,
    days,
    longestRun: longestRunOf(active, range.start, range.end),
    currentStreak: bestStreak(s, userId).days,
    photos: pickPhotos(s, feed, 6),
    photoCount: feed.length,
    topJourney,
    journeys: perRoom.size,
    quote: top ? { text: top.text, date: top.date, roomId: top.roomId, source: top.source } : null,
    cheerers,
    reactionsReceived: reactions,
    commentsReceived: comments,
    bestDay,
  };
}

/* ───────────────────────── 旅程結束：我的成長回顧 ───────────────────────── */

export type MilestoneKind = "first_check_in" | "first_photo" | "streak" | "minutes" | "best_day" | "last_check_in";

export interface Milestone {
  kind: MilestoneKind;
  date: DateKey;
  /** streak：天數；minutes：累積分鐘；best_day：那天的分鐘（或打卡數） */
  value: number;
}

export interface JourneyReview {
  room: Room;
  start: DateKey;
  end: DateKey;
  totalDays: number;
  activeDays: number;
  checkIns: number;
  minutes: number;
  /** 圖表：天數 ≤ 35 一天一格，否則一週一格 */
  chart: { label: DateKey; minutes: number; checkIns: number }[];
  chartUnit: "day" | "week";
  /** 最長連續有紀錄的天數 */
  longestRun: number;
  firstPhoto: FeedPost | null;
  lastPhoto: FeedPost | null;
  /** 前 7 天與最後 7 天（有紀錄的）每天平均分鐘 */
  firstWeekAvg: number;
  lastWeekAvg: number;
  milestones: Milestone[];
  quotes: Quote[];
  cheerers: Cheerer[];
  reactionsReceived: number;
  commentsReceived: number;
  members: number;
  photoCount: number;
}

const MINUTE_MARKS = [60, 300, 600, 1000, 2000, 3000, 5000, 10000];
const RUN_MARKS = [3, 7, 14, 21, 30, 50, 100];

/** 旅程的最後一天：有結束日用結束日（還沒到就用今天）；沒有就用最後一筆紀錄或今天 */
function journeyEnd(s: PrototypeState, room: Room, today: DateKey): DateKey {
  if (room.endDate) return room.endDate < today ? room.endDate : today;
  if (room.status === "ended") {
    const ended = s.activities.filter((a) => a.roomId === room.id && a.activityType === "journey_ended").map((a) => todayKey(new Date(a.createdAt))).sort();
    if (ended.length) return ended[ended.length - 1];
    const last = s.records.filter((r) => r.roomId === room.id).map((r) => r.recordDate).sort();
    if (last.length) return last[last.length - 1];
  }
  return today;
}

export function journeyReview(s: PrototypeState, roomId: ID, userId: ID = s.currentUserId, today: DateKey = todayKey()): JourneyReview | null {
  const room = getRoom(s, roomId);
  if (!room) return null;
  const end = journeyEnd(s, room, today);
  const start = room.startDate <= end ? room.startDate : end;
  const range = { start, end };
  const recs = myRecords(s, userId, range, roomId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const days = series(s, recs, start, end);
  const active = new Set<DateKey>(recs.map((r) => r.recordDate));
  for (const j of s.journalEntries) if (j.userId === userId && j.roomId === roomId && inRange(j.entryDate, range)) active.add(j.entryDate);
  const minutes = days.reduce((a, d) => a + d.minutes, 0);

  const totalDays = days.length;
  const weekly = totalDays > 35;
  const chart = weekly
    ? Array.from({ length: Math.ceil(totalDays / 7) }, (_, i) => {
        const slice = days.slice(i * 7, i * 7 + 7);
        return { label: slice[0].date, minutes: slice.reduce((a, d) => a + d.minutes, 0), checkIns: slice.reduce((a, d) => a + d.checkIns, 0) };
      })
    : days.map((d) => ({ label: d.date, minutes: d.minutes, checkIns: d.checkIns }));

  const feed = snapFeed(s, roomId)
    .filter((p) => p.userId === userId && inRange(p.date, range))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const firstPhoto = feed[0] ?? null;
  const lastPhoto = feed.length > 1 ? feed[feed.length - 1] : null;

  const activeList = days.filter((d) => d.minutes > 0 || d.checkIns > 0);
  const avg = (xs: DayValue[]) => (xs.length ? Math.round(xs.reduce((a, d) => a + d.minutes, 0) / xs.length) : 0);
  const firstWeekAvg = avg(activeList.slice(0, 7));
  const lastWeekAvg = avg(activeList.slice(-7));

  // 里程碑：照時間走一遍
  const milestones: Milestone[] = [];
  if (recs[0]) milestones.push({ kind: "first_check_in", date: recs[0].recordDate, value: 1 });
  if (firstPhoto) milestones.push({ kind: "first_photo", date: firstPhoto.date, value: 1 });
  let cum = 0;
  let run = 0;
  for (const d of days) {
    const before = cum;
    cum += d.minutes;
    // 這天跨過的最大分鐘門檻
    const crossed = MINUTE_MARKS.filter((m) => before < m && cum >= m);
    if (crossed.length) milestones.push({ kind: "minutes", date: d.date, value: crossed[crossed.length - 1] });
    run = active.has(d.date) ? run + 1 : 0;
    // 每個連續門檻只記第一次達到（斷掉重來再到 3 天不重記）
    if (RUN_MARKS.includes(run) && !milestones.some((m) => m.kind === "streak" && m.value === run)) milestones.push({ kind: "streak", date: d.date, value: run });
  }
  let best: DayValue | null = null;
  for (const d of days) if (d.minutes > 0 && (!best || d.minutes > best.minutes)) best = d;
  if (best) milestones.push({ kind: "best_day", date: best.date, value: best.minutes });
  const lastRec = recs[recs.length - 1];
  if (lastRec && recs.length > 1) milestones.push({ kind: "last_check_in", date: lastRec.recordDate, value: recs.length });
  // 同一種的門檻只留最高的、依日期排、最多 6 個
  const top = (k: MilestoneKind) => Math.max(0, ...milestones.filter((m) => m.kind === k).map((m) => m.value));
  const keep = milestones.filter((m) => !(m.kind === "minutes" || m.kind === "streak") || m.value === top(m.kind));
  keep.sort((a, b) => a.date.localeCompare(b.date) || order(a.kind) - order(b.kind));

  // 句子：第一則、中間、最後一則（自己的心得與打卡時寫的話，依日期）
  const cands = quoteCandidates(s, userId, range, roomId).sort((a, b) => a.date.localeCompare(b.date));
  const uniq = cands.filter((q, i) => cands.findIndex((o) => o.text === q.text) === i);
  const quotes: Quote[] = [];
  if (uniq.length <= 3) quotes.push(...uniq);
  else for (const i of [0, Math.floor((uniq.length - 1) / 2), uniq.length - 1]) quotes.push(uniq[i]);

  const { cheerers, reactions, comments } = cheerersOf(s, userId, range, roomId);
  return {
    room,
    start,
    end,
    totalDays,
    activeDays: active.size,
    checkIns: recs.length,
    minutes: Math.round(minutes),
    chart,
    chartUnit: weekly ? "week" : "day",
    longestRun: longestRunOf(active, start, end),
    firstPhoto,
    lastPhoto,
    firstWeekAvg,
    lastWeekAvg,
    milestones: keep.slice(0, 6),
    quotes: quotes.map(({ text, date, roomId: r, source }) => ({ text, date, roomId: r, source })),
    cheerers,
    reactionsReceived: reactions,
    commentsReceived: comments,
    members: getRoomMembers(s, roomId).length,
    photoCount: feed.length,
  };
}

function order(k: MilestoneKind): number {
  return ["first_check_in", "first_photo", "minutes", "streak", "best_day", "last_check_in"].indexOf(k);
}

/** 旅程結束了嗎（狀態結束，或結束日已經過了） */
export function journeyIsOver(room: Room, today: DateKey = todayKey()): boolean {
  return room.status === "ended" || (room.endDate !== null && room.endDate < today);
}
