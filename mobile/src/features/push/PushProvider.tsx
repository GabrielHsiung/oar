/**
 * 推播（M3）：掛在 app/_layout.tsx（DataProvider、ToastProvider、BottomSheetModalProvider 裡面）。
 *
 * - 登入後：這台裝置已授權、沒在設定裡關掉 → 把原生 token 存到伺服器（register_push_token）；token 換了自動更新；
 *   回前景時重新讀權限（使用者可能剛在系統設定打開）。登出前刪掉（lib/auth.tsx 的 signOut）。
 * - 什麼時候問權限：**不在第一次打開時問**。拍完照片（自己的照片數變多）後，先用自己的面板問一次
 *   （PushAskSheet，最多 2 次、隔 5 天），按「開啟通知」才跳系統詢問；或在「我 › 通知與敲一下」打開。
 * - App 在前景：不跳系統通知（setNotificationHandler 全部 false），改成頂部 App 內橫幅（InAppBanner）。
 *   推播和 Realtime 讀到的新通知都走 emitIncoming（同一則只處理一次）→ 社交畫面可以用 useIncomingPush／useIncomingPoke
 *   自己接（回傳 true 就不顯示預設橫幅）。
 * - 點系統通知（背景／被關掉時）→ 照推播裡的 route 打開（房間聊天、大家的瞬間、限時動態、相機預選房間、房間設定）。
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { usePathname, useRouter, type Href } from "expo-router";
import { getProfile } from "@paipai/core/selectors";
import type { AppNotification, PrototypeState } from "@paipai/core/types";
import { selectState, useData } from "@/data/store";
import { useAuth } from "@/lib/auth";
import { haptics } from "@/lib/haptics";
import {
  ensureAndroidChannels,
  getPushPermission,
  isPushEnabledPref,
  markSoftAsked,
  pushUnsupportedReason,
  readPushData,
  registerDevice,
  routeFor,
  shouldSoftAsk,
} from "@/lib/push";
import { InAppBanner } from "./InAppBanner";
import { enablePush } from "./actions";
import { PushAskSheet } from "./PushAskSheet";
import { syncPushLocale } from "@/features/notify/prefs";
import { channelFor, emitIncoming, markIncomingSeen, pushStatus, setIncomingFallback, type IncomingPush } from "./state";
import { localized, tr } from "@/i18n";

// App 在前景時不跳系統通知（改成 App 內橫幅，見 addNotificationReceivedListener）
if (Platform.OS === "android" || Platform.OS === "ios") {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }),
    });
  } catch {
    /* 沒有原生模組（例如測試環境） */
  }
}

/** 打開推播帶的 App 內路徑。相機（/?room=…）在分頁的根：用 dismissTo 回去，不要疊一層新的 */
export function openPushRoute(router: ReturnType<typeof useRouter>, route: string) {
  try {
    // 分頁（相機、動態、旅程、探索）：回到分頁那一層切過去，不要疊一層新的
    if (route === "/" || route.startsWith("/?") || /^\/(feed|rooms|explore|me)(\?|$)/.test(route)) router.dismissTo(route as Href);
    else router.push(route as Href);
  } catch {
    try {
      router.navigate(route as Href);
    } catch {
      /* 路徑不存在（舊版 App 收到新類型）：留在原地 */
    }
  }
}

const TOPIC_TITLES: Record<string, string> = localized(() => ({
  join_request: tr("push.someoneWantsToJoin"),
  join_approved: tr("push.youreIn"),
  join_rejected: tr("push.joinRequestUpdate"),
  quiz: tr("push.aNewQuizFromThe"),
  friend_posted: tr("push.aFriendJustSnapped"),
}));
const TITLES: Record<string, string> = localized(() => ({
  started: tr("push.aBuddySetOff"),
  done: tr("push.aBuddyHitTodaysGoal"),
  chat: tr("push.newChatMessage"),
  posted: tr("push.aFriendJustSnapped"),
}));

/** Realtime 讀到的通知 → 橫幅內容（和 send-push 的標題規則相同） */
function fromRow(n: AppNotification, s: PrototypeState): IncomingPush {
  const poke = n.kind === "nudge" && !!n.senderId;
  const reminder = n.kind === "nudge" && !n.senderId && !n.topic;
  const name = n.senderId ? (getProfile(s, n.senderId)?.displayName ?? tr("common.buddy")) : tr("common.buddy");
  const title = n.topic ? (TOPIC_TITLES[n.topic] ?? tr("common.paipai")) : reminder ? tr("push.dailyReminder") : poke ? tr("push.knockedOnYourDoor", { name }) : (TITLES[n.kind] ?? tr("common.paipai"));
  return {
    id: n.id,
    source: "realtime",
    kind: n.kind,
    topic: n.topic,
    roomId: n.roomId,
    senderId: n.senderId,
    title,
    body: n.body,
    route: routeFor({ kind: n.kind, topic: n.topic, roomId: n.roomId, senderId: n.senderId, route: null }),
    channel: channelFor(n.kind, n.topic, n.senderId),
    isPoke: poke,
  };
}

function fromPush(n: Notifications.Notification): IncomingPush {
  const d = readPushData(n);
  return {
    id: d.notificationId ?? n.request.identifier,
    source: "push",
    kind: d.kind,
    topic: d.topic,
    roomId: d.roomId,
    senderId: d.senderId,
    title: n.request.content.title ?? tr("common.paipai"),
    body: n.request.content.body ?? "",
    route: routeFor(d),
    channel: d.channel ?? channelFor(d.kind, d.topic, d.senderId),
    isPoke: d.kind === "nudge" && !!d.senderId,
  };
}

async function refreshStatus(userId: string | null) {
  const unsupported = pushUnsupportedReason();
  const permission = unsupported ? null : await getPushPermission();
  pushStatus.set({ unsupported, permission, enabledPref: isPushEnabledPref() });
  if (!userId || unsupported || permission?.status !== "granted" || !isPushEnabledPref()) {
    pushStatus.set({ registered: false });
    return;
  }
  const ok = await registerDevice(userId).catch(() => false);
  pushStatus.set({ registered: ok });
  // 推播文字用 App 的語言（伺服器 push_prefs.locale）
  if (ok) void syncPushLocale();
}

export function PushProvider({ children }: { children: ReactNode }) {
  const { ready, session, userId } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  const userRef = useRef(userId);
  userRef.current = userId;

  const [banner, setBanner] = useState<IncomingPush | null>(null);
  const [asking, setAsking] = useState(false);
  const pending = useRef<string | null>(null);
  const [pendingTick, setPendingTick] = useState(0);
  const foregroundAt = useRef(Date.now());

  // 登入／換人：讀權限、註冊 token；回前景再檢查一次
  useEffect(() => {
    void ensureAndroidChannels();
    if (!ready) return;
    void refreshStatus(userId);
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") return;
      foregroundAt.current = Date.now();
      void refreshStatus(userRef.current);
    });
    return () => sub.remove();
  }, [ready, userId]);

  // token 換了（重灌、系統更新 FCM token）→ 重新註冊
  useEffect(() => {
    if (pushUnsupportedReason()) return;
    const sub = Notifications.addPushTokenListener((t) => {
      const uid = userRef.current;
      if (uid && typeof t.data === "string") void registerDevice(uid, { force: true, token: t.data }).then((ok) => pushStatus.set({ registered: ok }));
    });
    return () => sub.remove();
  }, []);

  // 預設橫幅：正在看那個房間的聊天／那個人的限時動態時不跳
  const showBanner = useCallback((p: IncomingPush) => {
    const path = pathRef.current ?? "";
    if (p.kind === "chat" && p.roomId && path.startsWith(`/room/${p.roomId}`)) return;
    if (p.topic === "friend_posted" && p.senderId && path.startsWith(`/story/${p.senderId}`)) return;
    if (p.isPoke) {
      // 「叩叩」
      haptics.light();
      setTimeout(() => haptics.light(), 90);
    } else haptics.light();
    setBanner(p);
  }, []);
  useEffect(() => {
    setIncomingFallback(showBanner);
    return () => setIncomingFallback(null);
  }, [showBanner]);

  // 前景收到推播
  useEffect(() => {
    if (pushUnsupportedReason()) return;
    const sub = Notifications.addNotificationReceivedListener((n) => emitIncoming(fromPush(n)));
    return () => sub.remove();
  }, []);

  // 點了系統通知（背景、被關掉時打開）
  useEffect(() => {
    if (pushUnsupportedReason()) return;
    const handled = new Set<string>();
    const handle = (r: Notifications.NotificationResponse | null) => {
      if (!r || r.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
      const key = r.notification.request.identifier;
      if (handled.has(key)) return;
      handled.add(key);
      const p = fromPush(r.notification);
      markIncomingSeen(p.id);
      void Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
      if (!p.route) return;
      pending.current = p.route;
      setPendingTick((t) => t + 1);
    };
    void Notifications.getLastNotificationResponseAsync()
      .then(handle)
      .catch(() => undefined);
    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    return () => sub.remove();
  }, []);

  // 登入狀態讀完、畫面掛好後才跳轉（冷啟動時 Stack 還沒準備好）
  useEffect(() => {
    if (!ready || !session || !pending.current) return;
    const route = pending.current;
    pending.current = null;
    const t = setTimeout(() => openPushRoute(router, route), 60);
    return () => clearTimeout(t);
  }, [ready, session, pendingTick, router]);

  const open = useCallback(
    (p: IncomingPush) => {
      setBanner(null);
      if (p.route) openPushRoute(router, p.route);
    },
    [router],
  );
  const close = useCallback(() => setBanner(null), []);

  // 拍完照片後問一次要不要開通知
  const maybeAsk = useCallback(async () => {
    const uid = userRef.current;
    if (!uid || pushUnsupportedReason() || !isPushEnabledPref()) return;
    const perm = await getPushPermission();
    if (perm.status === "granted") {
      const ok = await registerDevice(uid).catch(() => false);
      pushStatus.set({ registered: ok, permission: perm });
      return;
    }
    // 還沒問過，或 Android 上按過一次「不允許」但系統還能再問 → 用自己的面板先問
    const askable = perm.status === "undetermined" || (perm.status === "denied" && perm.canAskAgain);
    if (!askable || !shouldSoftAsk()) return;
    // 等拍照的慶祝動畫跑完
    setTimeout(() => {
      if (AppState.currentState !== "active" || userRef.current !== uid) return;
      markSoftAsked();
      setAsking(true);
    }, 1800);
  }, []);

  // 登入後打開 App 就主動問一次（不用等到拍照，也不用自己去設定頁開）；次數限制見 shouldSoftAsk
  useEffect(() => {
    if (!userId) return;
    const t = setTimeout(() => void maybeAsk(), 2500);
    return () => clearTimeout(t);
  }, [userId, maybeAsk]);

  const accept = useCallback(() => {
    setAsking(false);
    const uid = userRef.current;
    if (uid) void enablePush(uid);
  }, []);
  const later = useCallback(() => setAsking(false), []);

  return (
    <>
      {children}
      {session ? <RealtimeIncoming foregroundAt={foregroundAt} /> : null}
      {session ? <PhotoWatcher onFirstNewPhoto={maybeAsk} /> : null}
      <InAppBanner item={banner} onOpen={open} onClose={close} />
      <PushAskSheet open={asking} onAccept={accept} onLater={later} />
    </>
  );
}

/**
 * Realtime 讀到的新通知（推播沒設定、或推播比 Realtime 慢時也有橫幅）。
 * 只處理 90 秒內、還沒讀、給我的；剛回前景 5 秒內的整份重讀不跳（那些系統通知已經看過了）。
 */
function RealtimeIncoming({ foregroundAt }: { foregroundAt: { current: number } }) {
  const st = useData(selectState);
  const offset = useData((s) => s.sync.clockOffsetMs);
  const seededFor = useRef<string | null>(null);
  useEffect(() => {
    if (!st) return;
    const me = st.currentUserId;
    if (seededFor.current !== me) {
      seededFor.current = me;
      for (const n of st.notifications) markIncomingSeen(n.id);
      return;
    }
    const now = Date.now() + offset;
    const justBack = Date.now() - foregroundAt.current < 5000;
    for (const n of st.notifications) {
      if (n.targetUserId !== me || n.readAt) continue;
      if (justBack || now - Date.parse(n.createdAt) > 90_000) {
        markIncomingSeen(n.id);
        continue;
      }
      emitIncoming(fromRow(n, st));
    }
  }, [st, offset, foregroundAt]);
  return null;
}

/** 我的照片數（紀錄的抵達／出發照＋心得照片＋計時中的出發照）變多 → 剛拍了一張 */
function PhotoWatcher({ onFirstNewPhoto }: { onFirstNewPhoto: () => void }) {
  const count = useData((s) => {
    const st = s.state;
    if (!st) return -1;
    const me = st.currentUserId;
    let c = 0;
    for (const r of st.records) if (r.userId === me && (r.photo || r.startPhoto)) c++;
    for (const j of st.journalEntries) if (j.userId === me && j.photo) c++;
    // 出發照（計時中）：結束後變成紀錄的 startPhoto，總數不變，不會再問一次
    for (const x of st.sessions) if (x.userId === me && x.startPhoto) c++;
    return c;
  });
  const last = useRef(count);
  useEffect(() => {
    const prev = last.current;
    last.current = count;
    if (prev >= 0 && count > prev) onFirstNewPhoto();
  }, [count, onFirstNewPhoto]);
  return null;
}
