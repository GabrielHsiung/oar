/**
 * 番茄鐘的本機通知（expo-notifications scheduleNotificationAsync，**不需要推播伺服器**）。
 *
 * - 排「接下來會發生的事」（model.upcoming）：專注結束、休息結束；自動開始下一輪時往後排好幾輪。
 *   App 在背景、螢幕關掉都會跳（Android AlarmManager／iOS UNCalendarNotificationTrigger）。
 * - 計劃沒變就不重排（簽名比對）；計時結束／切回一般／暫停中 → 全部取消。
 * - Android 頻道 `timer`（計時・番茄鐘，高重要性、震動兩下）。
 * - App 在前景時 PushProvider 不跳系統通知（setNotificationHandler 全 false），PomodoroDriver 自己用 Toast＋觸感提醒，
 *   並把這種通知從 App 內橫幅攔掉（data.kind = "pomodoro"）。點通知 → 相機（data.route = "/"，計時畫面在那裡）。
 * - Android 12+ 沒有「精確鬧鐘」權限時系統可能晚幾分鐘送（setAndAllowWhileIdle）；回到 App 時一定是對的（從時間戳算）。
 */
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { getPushPermission, requestPushPermission } from "@/lib/push";
import { storage } from "@/lib/storage";
import type { PomoEvent } from "./model";
import { onLocaleChange, tr } from "@/i18n";

export const POMO_KIND = "pomodoro";
const CHANNEL = "timer";
const IDS_KEY = "pomo:notifs";
/** 只問一次（使用者拒絕了就不再煩他；設定 › 通知可以自己打開） */
const ASKED_KEY = "pomo:asked";
let lastSig: string | null = null;
let channel: Promise<unknown> | null = null;

function ensureChannel() {
  if (Platform.OS !== "android") return Promise.resolve();
  channel ??= Notifications.setNotificationChannelAsync(CHANNEL, {
    name: tr("pomodoro.timerPomodoro"),
    description: tr("pomodoro.focusTimesUpBreaksOver"),
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 200, 120, 200],
    lightColor: "#ff6b5e",
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  }).catch(() => null);
  return channel;
}

// 語言換了：頻道名稱跟著換（已經建立過才需要）
onLocaleChange(() => {
  if (!channel) return;
  channel = null;
  void ensureChannel();
});

function contentFor(e: PomoEvent, task: string): Notifications.NotificationContentInput {
  const data = { kind: POMO_KIND, route: "/", channel: CHANNEL };
  if (e.kind === "workDone")
    return { title: tr("pomodoro.roundDone", { round: e.round }), body: tr("pomodoro.minBreakGrabSomeWater", { task, brk: e.brk }), data, sound: "default" };
  if (e.auto) return { title: tr("pomodoro.roundStartsNow", { v: e.round + 1 }), body: tr("pomodoro.paipaisStillTimingYouYouve", { task }), data, sound: "default" };
  return { title: tr("pomodoro.breaksOverComeOnBack"), body: tr("pomodoro.openPaipaiAndTapNext", { task }), data, sound: "default" };
}

/** 取消所有番茄鐘的通知：看系統排著的（data.kind）＋自己記的 id（登出清掉 MMKV 後也找得到） */
async function cancelAllPomo(): Promise<boolean> {
  let ids: string[] = [];
  try {
    ids = JSON.parse(storage.getString(IDS_KEY) ?? "[]") as string[];
  } catch {
    /* 壞掉就當沒有 */
  }
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    for (const n of all) if ((n.content.data as { kind?: string } | null)?.kind === POMO_KIND) ids.push(n.identifier);
  } catch {
    /* 拿不到清單就只取消記得的 */
  }
  const uniq = [...new Set(ids)];
  await Promise.all(uniq.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)));
  return uniq.length > 0;
}

/**
 * 依計劃重排通知（同一份計劃不重排）。events 的時間是伺服器時鐘；offsetMs＝伺服器 − 裝置。
 * 權限還沒給的話不跳詢問（詢問只在使用者打開番茄鐘時，見 askNotifyPermission）。
 */
let chain: Promise<void> = Promise.resolve();
export function syncPomoNotifications(events: PomoEvent[], task: string, offsetMs: number): Promise<void> {
  // 依序執行（取消＋重排不能交錯）
  const run = () => syncNow(events, task, offsetMs).catch(() => undefined);
  chain = chain.then(run, run);
  return chain;
}

async function syncNow(events: PomoEvent[], task: string, offsetMs: number): Promise<void> {
  const now = Date.now();
  // 時間取到秒：offset 每次估計會差幾十毫秒，不要因此一直重排
  const plan = events.map((e) => ({ ...e, at: Math.round((e.at - offsetMs) / 1000) * 1000 })).filter((e) => e.at > now + 500);
  const sig = JSON.stringify([task, plan]);
  if (sig === lastSig) return;
  lastSig = sig;
  const had = await cancelAllPomo();
  if (!plan.length) {
    if (had) storage.remove(IDS_KEY);
    return;
  }
  const perm = await getPushPermission();
  if (perm.status !== "granted") {
    storage.remove(IDS_KEY);
    return;
  }
  await ensureChannel();
  const ids: string[] = [];
  for (const e of plan) {
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: contentFor(e, task),
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: e.at, channelId: CHANNEL },
      });
      ids.push(id);
    } catch {
      /* 排不了（權限剛被拿掉）就算了，回到 App 時畫面一樣是對的 */
    }
  }
  storage.set(IDS_KEY, JSON.stringify(ids));
}

export function cancelPomoNotifications() {
  return syncPomoNotifications([], "", 0);
}

/** 第一次打開番茄鐘：問一次通知權限（已經給過／拒絕過就不問）。回傳 true＝可以跳通知 */
export async function askNotifyPermission(): Promise<boolean> {
  const p = await getPushPermission();
  if (p.status === "granted") return true;
  if ((p.status === "denied" && !p.canAskAgain) || storage.getString(ASKED_KEY)) return false;
  storage.set(ASKED_KEY, "1");
  await ensureChannel();
  const r = await requestPushPermission();
  if (r.status === "granted") lastSig = null; // 剛拿到權限：下次同步一定重排
  return r.status === "granted";
}
