/**
 * 桌面小工具的資料（M3）：PrototypeState → 一小份 JSON（Android 與 iOS 共用同一個格式）。
 *
 * 純函式、只依賴 @paipai/core（沒有 React Native），App 和 Android 背景更新（headless JS）共用。
 *
 * 隱私：
 * - 朋友的照片來自 core snapFeed：已排除封鎖／被封鎖的人、我檢舉過的貼文、別人的私人任務。
 * - 我自己的計時如果是私人任務，桌面上只寫「私人任務」（桌面是別人也看得到的地方）。
 * - 不放任何網址或 token；照片是 App 下載、縮小後的本機檔（Android）／base64（iOS App Group）。
 */
import { addDays, formatClock, formatRelative, todayKey } from "@paipai/core/dates";
import { bestStreak, getProfile, getRoom, snapFeed, type FeedPost } from "@paipai/core/selectors";
import type { ID, PrototypeState } from "@paipai/core/types";
import { tr } from "@/i18n";

export const WIDGET_DATA_VERSION = 1;

export interface WidgetFriend {
  postId: ID;
  userId: ID;
  name: string;
  /** 旅程（房間）名稱 */
  room: string;
  /** 任務名稱（沒有為空字串） */
  task: string;
  /** 照片說明（最多 40 字） */
  caption: string;
  /** ISO */
  createdAt: string;
  /** 照片參照（sb:…）：App 用它判斷要不要重新下載縮圖；小工具不直接用 */
  photoRef: string;
}

export interface WidgetSession {
  /** 任務名稱（私人任務＝「私人任務」） */
  task: string;
  running: boolean;
  /** 先前各段累積的秒數 */
  accumulatedSec: number;
  /** 目前這一段開始的時間（**裝置時鐘** ms）；暫停中為 null */
  resumedAt: number | null;
  /** 第一次出發的時間（裝置時鐘 ms） */
  startedAt: number;
}

export interface WidgetData {
  v: number;
  signedIn: boolean;
  /** 寫入時間（ms） */
  updatedAt: number;
  /** 寫入當時的「今天」（使用者時區的 YYYY-MM-DD） */
  day: string;
  /** 最新一張朋友的照片；沒有為 null */
  friend: WidgetFriend | null;
  /** 🔥 所有進行中旅程裡最長的連續天數 */
  streak: number;
  /** 今天已經記錄過（任何旅程） */
  doneToday: boolean;
  session: WidgetSession | null;
}

export const signedOutData = (now = Date.now()): WidgetData => ({
  v: WIDGET_DATA_VERSION,
  signedIn: false,
  updatedAt: now,
  day: todayKey(new Date(now)),
  friend: null,
  streak: 0,
  doneToday: false,
  session: null,
});

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

/** 最新一張「別人」的照片（snapFeed 已經新到舊、已過濾封鎖與私人任務） */
export function latestFriendPost(state: PrototypeState): FeedPost | null {
  const me = state.currentUserId;
  for (const p of snapFeed(state)) {
    if (p.userId === me) continue;
    if (!p.photo || !p.photo.startsWith("sb:")) continue; // 別台裝置的 pending:／本機檔看不到
    return p;
  }
  return null;
}

/**
 * @param clockOffsetMs 伺服器時鐘 − 裝置時鐘（state.sessions 存的是伺服器時鐘；小工具用裝置時鐘算經過時間）
 */
export function buildWidgetData(state: PrototypeState, now: number = Date.now(), clockOffsetMs = 0): WidgetData {
  const me = state.currentUserId;
  const day = todayKey(new Date(now));

  const post = latestFriendPost(state);
  let friend: WidgetFriend | null = null;
  if (post) {
    const author = getProfile(state, post.userId);
    friend = {
      postId: post.id,
      userId: post.userId,
      name: clip(author?.displayName?.trim() || tr("common.friend"), 16),
      room: clip(getRoom(state, post.roomId)?.name ?? "", 20),
      task: clip(post.task?.title ?? "", 20),
      caption: clip(post.caption.trim(), 40),
      createdAt: post.createdAt,
      photoRef: post.photo,
    };
  }

  const doneToday =
    state.records.some((r) => r.userId === me && r.recordDate === day) ||
    state.journalEntries.some((j) => j.userId === me && j.entryDate === day && !!j.photo);

  const s = state.sessions.find((x) => x.userId === me) ?? null;
  let session: WidgetSession | null = null;
  if (s) {
    const task = state.tasks.find((t) => t.id === s.taskId);
    const toDevice = (iso: string) => new Date(iso).getTime() - clockOffsetMs;
    session = {
      task: task?.isPrivate ? tr("widgets.privateTask") : clip(task?.title ?? tr("common.timer"), 20),
      running: s.status === "running" && !!s.resumedAt,
      accumulatedSec: Math.max(0, Math.round(s.accumulatedSeconds)),
      resumedAt: s.status === "running" && s.resumedAt ? toDevice(s.resumedAt) : null,
      startedAt: toDevice(s.startTime),
    };
  }

  return {
    v: WIDGET_DATA_VERSION,
    signedIn: true,
    updatedAt: now,
    day,
    friend,
    streak: bestStreak(state, me).days,
    doneToday,
    session,
  };
}

/* ───────── 小工具畫面用（render 時才算，資料舊了也合理） ───────── */

export interface TodayView {
  kind: "signedOut" | "timer" | "done" | "todo";
  streak: number;
  /** 主要文字 */
  title: string;
  /** 次要文字 */
  subtitle: string;
}

/** 經過的秒數（裝置時鐘） */
export function sessionElapsed(s: WidgetSession, now: number = Date.now()): number {
  return s.accumulatedSec + (s.running && s.resumedAt ? Math.max(0, (now - s.resumedAt) / 1000) : 0);
}

export function formatMinutes(sec: number): string {
  const m = Math.floor(sec / 60);
  if (m < 1) return tr("widgets.under1Min");
  if (m < 60) return tr("widgets.min", { m });
  const h = Math.floor(m / 60);
  return m % 60 ? tr("widgets.hrMin", { h, v: m % 60 }) : tr("widgets.hr", { h });
}

/**
 * 「今天」小工具要顯示什麼。資料可能是幾十分鐘前寫的（Android 最快 30 分鐘更新一次）：
 * - 跨日了：今天當然還沒拍；連續天數只有在資料是昨天寫的才沿用（再更早可能已經斷了 → 0）。
 * - 計時中：主文字是「幾點出發」（不會過時），經過時間只當補充。
 */
export function todayView(d: WidgetData | null, now: number = Date.now()): TodayView {
  if (!d || !d.signedIn) return { kind: "signedOut", streak: 0, title: tr("widgets.openPaipai"), subtitle: tr("widgets.signInToSeeTodays") };
  const today = todayKey(new Date(now));
  const sameDay = d.day === today;
  const streak = sameDay || (d.day === addDays(today, -1) && d.doneToday) ? d.streak : 0;
  if (d.session) {
    const startIso = new Date(d.session.startedAt).toISOString();
    if (!d.session.running) return { kind: "timer", streak, title: d.session.task, subtitle: tr("widgets.pausedSoFar", { minutes: formatMinutes(d.session.accumulatedSec) }) };
    return { kind: "timer", streak, title: d.session.task, subtitle: tr("widgets.timingSetOffAt", { clock: formatClock(startIso) }) };
  }
  if (sameDay && d.doneToday) return { kind: "done", streak, title: tr("widgets.snappedToday"), subtitle: streak > 0 ? tr("widgets.dayStreakSeeYouTomorrow", { streak }) : tr("widgets.letsKeepItUpTomorrow") };
  return { kind: "todo", streak, title: tr("widgets.haventSnappedToday"), subtitle: streak > 0 ? tr("widgets.snapOneToMakeDays", { v: streak + 1 }) : tr("widgets.snapOneToLightTodays") };
}

/** 朋友照片的時間：「3 分鐘前」（一天內）或「12/8」 */
export function friendTime(iso: string, now: number = Date.now()): string {
  const diff = now - Date.parse(iso);
  if (diff < 24 * 3600_000) return formatRelative(iso, new Date(now));
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

/** 深連結（scheme＝app.config.ts 的 scheme） */
export const SCHEME = "app.paipai.social";
export const links = {
  /** 打開那位朋友的限時動態（看得到這張照片）；24 小時前的照片改開「大家的瞬間」 */
  friend: (f: WidgetFriend | null, now: number = Date.now()) =>
    f && now - Date.parse(f.createdAt) < 24 * 3600_000 ? `${SCHEME}://story/${encodeURIComponent(f.userId)}` : `${SCHEME}://feed`,
  camera: `${SCHEME}://`,
  feed: `${SCHEME}://feed`,
};
