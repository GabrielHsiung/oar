/**
 * 原生推播（M3）：權限、裝置 token、Android 通知頻道、推播內容解析。
 *
 * - token 用 getDevicePushTokenAsync()：Android＝FCM registration token、iOS＝APNs device token。
 *   **不經過 Expo 推播服務、不需要 Expo 帳號**；伺服器（supabase/functions/send-push）直接送 FCM HTTP v1／APNs。
 * - 存到 Supabase：register_push_token(p_token, p_platform, p_app_version)；登出／關掉時直接刪 native_push_tokens 自己那一列（RLS）。
 * - 這台裝置的開關、上次的 token、問過幾次權限：獨立的 MMKV `paipai-push`（登出 clearAll 主 MMKV 時不會被清掉）。
 * - Android 沒有 google-services.json 的建置（app.config.ts extra.androidPush = false）：推播關閉，不報錯。
 *
 * 畫面不要直接用這個檔：用 src/features/push（PushProvider、usePushStatus、useIncomingPush…）。
 */
import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { createMMKV } from "react-native-mmkv";
import { supabase } from "./supabase";
import { localized, onLocaleChange, tr } from "@/i18n";

const store = createMMKV({ id: "paipai-push" });
const K = {
  /** "off"＝使用者在設定裡關掉這台裝置的推播；沒有值＝沒關 */
  enabled: "enabled",
  /** 上次註冊到伺服器的 token 與帳號 */
  token: "token",
  tokenUser: "tokenUser",
  /** 上次註冊時間（ms）：每天最多重新註冊一次（更新 last_seen_at） */
  registeredAt: "registeredAt",
  /** 自己的「要開通知嗎？」問過幾次、上次什麼時候 */
  askCount: "askCount",
  askedAt: "askedAt",
} as const;

/* ───────────────────────── 這台裝置能不能推播 ───────────────────────── */

export type PushUnsupportedReason = "simulator" | "no-firebase" | "web";

/** null＝可以；否則是不能的原因（模擬器、Android 這次建置沒有 google-services.json） */
export function pushUnsupportedReason(): PushUnsupportedReason | null {
  if (Platform.OS !== "android" && Platform.OS !== "ios") return "web";
  if (!Device.isDevice) return "simulator";
  if (Platform.OS === "android" && Constants.expoConfig?.extra?.androidPush !== true) return "no-firebase";
  return null;
}

export const isPushSupported = () => pushUnsupportedReason() === null;

/** 使用者有沒有在設定裡關掉（預設開） */
export const isPushEnabledPref = () => store.getString(K.enabled) !== "off";
export function setPushEnabledPref(on: boolean) {
  store.set(K.enabled, on ? "on" : "off");
}

/* ───────────────────────── 權限 ───────────────────────── */

export type PushPermission = { status: "granted" | "denied" | "undetermined"; canAskAgain: boolean };

export async function getPushPermission(): Promise<PushPermission> {
  try {
    const p = await Notifications.getPermissionsAsync();
    const granted = p.granted || p.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
    return { status: granted ? "granted" : p.status === "undetermined" ? "undetermined" : "denied", canAskAgain: p.canAskAgain };
  } catch {
    return { status: "denied", canAskAgain: false };
  }
}

/** 跳系統的權限詢問（Android 13+／iOS）。Android 12 以下不用問，直接是 granted。 */
export async function requestPushPermission(): Promise<PushPermission> {
  try {
    await ensureAndroidChannels();
    const p = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: false, allowSound: true },
    });
    return { status: p.granted ? "granted" : p.status === "undetermined" ? "undetermined" : "denied", canAskAgain: p.canAskAgain };
  } catch {
    return { status: "denied", canAskAgain: false };
  }
}

/** 自己的「要開通知嗎？」（在系統詢問之前）：最多問 2 次，兩次之間至少隔 5 天 */
export function shouldSoftAsk(now = Date.now()): boolean {
  const count = store.getNumber(K.askCount) ?? 0;
  const at = store.getNumber(K.askedAt) ?? 0;
  return count < 2 && now - at > 5 * 24 * 3600 * 1000;
}
export function markSoftAsked(now = Date.now()) {
  store.set(K.askCount, (store.getNumber(K.askCount) ?? 0) + 1);
  store.set(K.askedAt, now);
}

/* ───────────────────────── Android 通知頻道 ───────────────────────── */

/** 和 send-push 的 channel 名稱一致（social／poke／reminder／friend_posted；M4：recap 回顧、journey 旅程） */
export type PushChannel = "social" | "poke" | "reminder" | "friend_posted" | "recap" | "journey";

const CHANNELS: { id: PushChannel; name: string; description: string; importance: Notifications.AndroidImportance }[] = localized(() => [
  { id: "social", name: tr("push.activity"), description: tr("push.buddiesSettingOffGoalsReached"), importance: Notifications.AndroidImportance.HIGH },
  { id: "poke", name: tr("push.knocks"), description: tr("push.aFriendKnockedOnYour"), importance: Notifications.AndroidImportance.HIGH },
  { id: "reminder", name: tr("push.reminders"), description: tr("push.dailyReminderOnlyIfYou"), importance: Notifications.AndroidImportance.DEFAULT },
  { id: "friend_posted", name: tr("push.aFriendJustSnapped2"), description: tr("push.aFriendInTheSame"), importance: Notifications.AndroidImportance.HIGH },
  { id: "journey", name: tr("notify.channelJourney"), description: tr("notify.channelJourneyDesc"), importance: Notifications.AndroidImportance.HIGH },
  { id: "recap", name: tr("notify.channelRecap"), description: tr("notify.channelRecapDesc"), importance: Notifications.AndroidImportance.DEFAULT },
]);

let channelsReady: Promise<void> | null = null;
/** 建立 Android 通知頻道（可以重複呼叫；名稱改了會更新，使用者調過的重要性不會被蓋掉） */
export function ensureAndroidChannels(): Promise<void> {
  if (Platform.OS !== "android") return Promise.resolve();
  channelsReady ??= Promise.all(
    CHANNELS.map((c) =>
      Notifications.setNotificationChannelAsync(c.id, {
        name: c.name,
        description: c.description,
        importance: c.importance,
        lightColor: "#1f95f2",
        vibrationPattern: c.id === "poke" ? [0, 60, 90, 60] : [0, 120],
        showBadge: true,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
      }).catch(() => null),
    ),
  ).then(() => undefined);
  return channelsReady;
}

// 語言換了：頻道名稱（系統設定 › 通知裡看到的）跟著換
onLocaleChange(() => {
  if (!channelsReady) return;
  channelsReady = null;
  void ensureAndroidChannels();
});

/* ───────────────────────── token 註冊 ───────────────────────── */

const appVersion = () => Constants.expoConfig?.version ?? null;
const platform = () => (Platform.OS === "ios" ? "ios" : "android");

async function nativeToken(): Promise<string | null> {
  try {
    const t = await Notifications.getDevicePushTokenAsync();
    return typeof t.data === "string" && t.data ? t.data : null;
  } catch {
    // Android 沒有 Firebase 設定、iOS 沒有 aps-environment／簽章 → 拿不到 token
    return null;
  }
}

/**
 * 把這台裝置的 token 存到伺服器（已授權、沒關掉、支援時）。
 * force＝false 時：同一個人、同一個 token、24 小時內註冊過就略過。
 * 回傳 true＝現在這台裝置會收到推播。
 */
export async function registerDevice(userId: string, opts: { force?: boolean; token?: string } = {}): Promise<boolean> {
  if (!isPushSupported() || !isPushEnabledPref()) return false;
  if ((await getPushPermission()).status !== "granted") return false;
  await ensureAndroidChannels();
  const token = opts.token ?? (await nativeToken());
  if (!token) return false;
  const fresh = Date.now() - (store.getNumber(K.registeredAt) ?? 0) < 24 * 3600 * 1000;
  if (!opts.force && fresh && store.getString(K.token) === token && store.getString(K.tokenUser) === userId) return true;
  const { error } = await supabase.rpc("register_push_token", { p_token: token, p_platform: platform(), p_app_version: appVersion() });
  if (error) return false;
  store.set(K.token, token);
  store.set(K.tokenUser, userId);
  store.set(K.registeredAt, Date.now());
  return true;
}

/** 從伺服器刪掉這台裝置（登出前、在設定裡關掉）。要在 signOut 之前呼叫（需要登入才刪得掉自己的）。 */
export async function unregisterDevice(): Promise<void> {
  const token = store.getString(K.token);
  if (token) {
    // RLS 只刪得到自己的那一列
    await supabase.from("native_push_tokens").delete().eq("token", token).then(
      () => undefined,
      () => undefined,
    );
  }
  store.remove(K.token);
  store.remove(K.tokenUser);
  store.remove(K.registeredAt);
}

/** 這台裝置現在有沒有註冊在某個帳號下（設定頁顯示用） */
export const registeredUser = () => store.getString(K.tokenUser) ?? null;

/** 登出前：刪掉伺服器上的 token（最多等 3 秒，離線就算了：伺服器送出失敗時會自己清掉失效的） */
export async function unregisterForSignOut(): Promise<void> {
  if (!store.getString(K.token)) return;
  await Promise.race([unregisterDevice(), new Promise<void>((r) => setTimeout(r, 3000))]);
  store.remove(K.token);
  store.remove(K.tokenUser);
  store.remove(K.registeredAt);
}

/* ───────────────────────── 推播內容 ───────────────────────── */

/** send-push 放在推播裡的資料（全部是字串） */
export interface PushData {
  notificationId: string | null;
  roomId: string | null;
  kind: "nudge" | "started" | "done" | "chat" | "posted" | string;
  topic: string | null;
  senderId: string | null;
  /** App 內路徑（expo-router），例如 /room/<id>?tab=chat、/story/<userId>、/?room=<id> */
  route: string | null;
  channel: PushChannel | null;
}

const str = (v: unknown) => (typeof v === "string" && v ? v : null);

/**
 * 從 expo-notifications 的 Notification 拿出 send-push 的資料。
 * iOS：content.data＝payload.body；Android：content.data＝data.body（JSON 字串）解析後；
 * 都拿不到時再看原始 FCM data（trigger.remoteMessage.data）。
 */
export function readPushData(n: Notifications.Notification): PushData {
  const content = n.request.content;
  let d: Record<string, unknown> = (content.data as Record<string, unknown> | null) ?? {};
  const trigger = n.request.trigger as unknown as { remoteMessage?: { data?: Record<string, unknown> }; payload?: Record<string, unknown> } | null;
  if (!str(d.route) && trigger?.remoteMessage?.data) {
    const raw = trigger.remoteMessage.data;
    try {
      d = typeof raw.body === "string" ? { ...raw, ...JSON.parse(raw.body) } : raw;
    } catch {
      d = raw;
    }
  }
  if (!str(d.route) && trigger?.payload && typeof trigger.payload.body === "object" && trigger.payload.body) {
    d = trigger.payload.body as Record<string, unknown>;
  }
  const route = str(d.route);
  return {
    // M4 推播佇列（push_queue）的推播帶 push_id、沒有 notification_id
    notificationId: str(d.notification_id) ?? str(d.push_id),
    roomId: str(d.room_id),
    kind: str(d.kind) ?? "",
    topic: str(d.topic),
    senderId: str(d.sender_id),
    // 只接受 App 內路徑（避免推播帶外部網址）
    route: route && route.startsWith("/") && !route.startsWith("//") ? route : null,
    channel: (str(d.channel) as PushChannel | null) ?? null,
  };
}

/** 依類型算出點了要去哪（伺服器沒給 route 時的備案；和 send-push 的規則相同） */
export function routeFor(p: Pick<PushData, "kind" | "topic" | "roomId" | "senderId" | "route">): string | null {
  if (p.route) return p.route;
  const r = p.roomId;
  if (p.topic === "friend_posted") return p.senderId ? `/story/${p.senderId}` : r ? `/feed?room=${r}` : "/feed";
  // M4（伺服器一定會給 route；這裡是備案）
  if (p.topic === "weekly_recap") return "/recap?period=week";
  if (p.topic === "monthly_recap") return "/recap?period=month";
  if ((p.topic === "journey_ended" || p.topic === "reflection_shared") && r) return `/room/${r}/review`;
  if (p.topic === "streak_risk" || p.topic === "inactive" || p.topic === "never_posted") return r ? `/?room=${r}` : "/";
  if ((p.topic === "reaction" || p.topic === "comment" || p.topic === "comment_reply" || p.topic === "cheer") && r) return `/feed?room=${r}`;
  if (!r) return null;
  if (p.topic === "join_request") return `/room/${r}/settings`;
  if (p.topic === "join_rejected") return "/rooms";
  if (p.topic) return `/room/${r}`;
  if (p.kind === "chat") return `/room/${r}?tab=chat`;
  if (p.kind === "nudge") return `/?room=${r}`;
  return `/feed?room=${r}`;
}
