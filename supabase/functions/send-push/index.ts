// 拍拍 — 送出推播：Web Push（網頁）＋ FCM HTTP v1（Android App）＋ APNs（iOS App）
// 由資料庫 trigger（public.push_notification）透過 pg_net 呼叫：body = { notification_id }；「朋友剛拍了」是 body = { friend_posted: {...} }；
// M4 的推播佇列（public.push_queue：互動、提醒與連續、回顧、旅程）是 body = { push_id }，文字在 copy.ts（依 push_prefs.locale 中／英）
// 用 header x-push-secret 驗證（值存在 public.app_config，只有伺服器讀得到）
//
// 原生推播的金鑰放在 Edge Function secrets（supabase secrets set …，見 docs/RN.md「M3 推播」）：
//   FCM_SERVICE_ACCOUNT  Firebase 服務帳戶 JSON（原文或 base64）→ 沒設定就不送 Android
//   APNS_KEY             Apple .p8 金鑰內容（原文、\n 跳脫或 base64）
//   APNS_KEY_ID          金鑰 ID（10 碼）
//   APNS_TEAM_ID         Team ID（10 碼）
//   APNS_BUNDLE_ID       app.paipai.social（沒設定就用這個）
//   APNS_PRODUCTION      "true"＝正式環境（TestFlight／App Store）；其他＝sandbox（Xcode 直接裝的開發版）
//   → APNS_KEY／APNS_KEY_ID／APNS_TEAM_ID 少一個就不送 iOS
// token 失效（FCM 404／UNREGISTERED、APNs 410／BadDeviceToken）→ 從 native_push_tokens 刪掉。
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { render, type Channel, type Locale, type QueueRow } from "./copy.ts";

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

/* ───────────────────────── 設定 ───────────────────────── */

let config: Record<string, string> | null = null;
let webPushReady = false;
async function loadConfig(): Promise<Record<string, string>> {
  if (config) return config;
  const { data, error } = await supabase.from("app_config").select("key, value");
  if (error) throw error;
  const c: Record<string, string> = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
  if (c.vapid_public && c.vapid_private) {
    webpush.setVapidDetails(c.vapid_subject ?? "mailto:noreply@example.com", c.vapid_public, c.vapid_private);
    webPushReady = true;
  }
  config = c;
  return c;
}

const env = (k: string) => {
  const v = Deno.env.get(k);
  return v && v.trim() ? v.trim() : null;
};

/** 原文、base64、或把換行寫成 \n 的 PEM／JSON 都收 */
function decodeSecret(raw: string): string {
  const s = raw.trim();
  if (s.startsWith("{") || s.startsWith("-----")) return s.replace(/\\n/g, "\n");
  try {
    return atob(s).trim();
  } catch {
    return s;
  }
}

/* ───────────────────────── 通知內容 ───────────────────────── */

interface Built {
  title: string;
  body: string;
  /** 網頁版路徑（Service Worker 點了開這裡） */
  url: string;
  /** App 內路徑（expo-router） */
  route: string;
  /** 同一類只留最新一則（Android tag、iOS collapse-id、Web tag） */
  tag: string;
  /** Android 通知頻道（App 端 mobile/src/lib/push.ts 建立） */
  channel: Channel;
  data: Record<string, string>;
}

const TOPIC_TITLES: Record<string, string> = {
  join_request: "有人想加入 🙋",
  join_approved: "加入申請通過 🎉",
  join_rejected: "加入申請結果",
  quiz: "房主出了小測驗 📝",
  friend_posted: "朋友剛拍了 📸",
};

const TITLES: Record<string, string> = {
  nudge: "有人敲了你一下 👋",
  started: "夥伴開始了 ⛵",
  done: "夥伴完成今天的目標 🎉",
  chat: "聊天室新訊息 💬",
  posted: "朋友剛拍了 📸",
};

interface NotificationRow {
  id: string;
  room_id: string;
  kind: string;
  topic: string | null;
  body: string;
  sender_id: string | null;
  target_user_id: string;
  rooms?: { name?: string } | null;
}

function build(n: NotificationRow, senderName: string | null, targetName: string | null = null): Built {
  const roomName = n.rooms?.name ?? null;
  const topic = n.topic ?? null;
  const reminder = n.kind === "nudge" && !n.sender_id && !topic;
  const poke = n.kind === "nudge" && !!n.sender_id;
  const r = n.room_id;

  const WEB_TOPIC: Record<string, string> = {
    join_request: `/r/${r}/settings#requests`,
    join_approved: `/r/${r}`,
    join_rejected: `/explore`,
    quiz: `/r/${r}/review`,
    friend_posted: `/r/${r}`,
  };
  const APP_TOPIC: Record<string, string> = {
    join_request: `/room/${r}/settings`,
    join_approved: `/room/${r}`,
    join_rejected: `/rooms`,
    quiz: `/room/${r}`,
    friend_posted: n.sender_id ? `/story/${n.sender_id}` : `/feed?room=${r}`,
  };

  let title: string;
  let body: string;
  if (topic) {
    title = TOPIC_TITLES[topic] ?? "拍拍";
    body = n.body;
  } else if (reminder) {
    title = "每日提醒 ⏰";
    body = n.body;
  } else if (poke) {
    // 「小明 敲了你一下 👋」＋ 快速訊息（body 不含名字）
    title = senderName ? `${senderName} 敲了你一下 👋` : TITLES.nudge;
    body = roomName ? `【${roomName}】${n.body}` : n.body;
  } else {
    title = TITLES[n.kind] ?? "拍拍";
    body = roomName ? `【${roomName}】${n.body}` : n.body;
  }
  if (topic === "friend_posted" && roomName) body = `【${roomName}】${n.body}`;
  // 聊天裡 @提到我：標題換成「提到你」
  if (n.kind === "chat" && targetName && n.body.includes(`@${targetName}`)) title = "有人在聊天室提到你 💬";

  const url = topic
    ? (WEB_TOPIC[topic] ?? `/r/${r}`)
    : n.kind === "chat"
      ? `/r/${r}/chat`
      : reminder
        ? `/r/${r}/tasks`
        : `/r/${r}`;
  const route = topic
    ? (APP_TOPIC[topic] ?? `/room/${r}`)
    : n.kind === "chat"
      ? `/room/${r}?tab=chat`
      : poke || reminder
        ? `/?room=${r}`
        : `/feed?room=${r}`;
  const channel: Channel = topic === "friend_posted" ? "friend_posted" : poke ? "poke" : reminder ? "reminder" : "social";
  // 敲一下每個人各一則；朋友剛拍了每個人各一則；其他照房間＋類型合併
  const tag = poke || topic === "friend_posted" ? `${r}-${topic ?? n.kind}-${n.sender_id}` : `${r}-${topic ?? n.kind}`;

  const data: Record<string, string> = {
    notification_id: n.id,
    room_id: r,
    kind: n.kind,
    route,
    url,
    channel,
  };
  if (topic) data.topic = topic;
  if (n.sender_id) data.sender_id = n.sender_id;
  return { title, body: body.slice(0, 300), url, route, tag: tag.slice(0, 64), channel, data };
}

/* ───────────────────────── JWT（WebCrypto） ───────────────────────── */

const enc = new TextEncoder();
const b64url = (buf: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof buf === "string" ? enc.encode(buf) : buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

function pemToDer(pem: string): ArrayBuffer {
  const b64 = pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

async function signJwt(header: Record<string, unknown>, claims: Record<string, unknown>, key: CryptoKey, alg: "RS256" | "ES256") {
  const input = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claims))}`;
  const sig =
    alg === "RS256"
      ? await crypto.subtle.sign({ name: "RSASSA-PKCS1-v1_5" }, key, enc.encode(input))
      : // ES256：WebCrypto 回傳的就是 JWS 要的 r||s（64 bytes）
        await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(input));
  return `${input}.${b64url(sig)}`;
}

/* ───────────────────────── FCM HTTP v1（Android） ───────────────────────── */

interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
  token_uri?: string;
}

let fcmAccount: ServiceAccount | null | undefined;
let fcmKey: CryptoKey | null = null;
let fcmAccess: { token: string; exp: number } | null = null;

function fcmConfig(): ServiceAccount | null {
  if (fcmAccount !== undefined) return fcmAccount;
  const raw = env("FCM_SERVICE_ACCOUNT");
  if (!raw) return (fcmAccount = null);
  try {
    const sa = JSON.parse(decodeSecret(raw)) as ServiceAccount;
    if (!sa.project_id || !sa.client_email || !sa.private_key) throw new Error("缺少 project_id／client_email／private_key");
    sa.private_key = sa.private_key.replace(/\\n/g, "\n");
    return (fcmAccount = sa);
  } catch (e) {
    console.error("FCM_SERVICE_ACCOUNT 讀不懂，略過 Android：", String(e));
    return (fcmAccount = null);
  }
}

async function fcmAccessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (fcmAccess && fcmAccess.exp - 120 > now) return fcmAccess.token;
  fcmKey ??= await crypto.subtle.importKey("pkcs8", pemToDer(sa.private_key), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const aud = sa.token_uri ?? "https://oauth2.googleapis.com/token";
  const assertion = await signJwt(
    { alg: "RS256", typ: "JWT" },
    { iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud, iat: now, exp: now + 3600 },
    fcmKey,
    "RS256",
  );
  const res = await fetch(aud, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  const json = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string };
  if (!res.ok || !json.access_token) throw new Error(`FCM OAuth 失敗 ${res.status} ${json.error ?? ""}`);
  fcmAccess = { token: json.access_token, exp: now + (json.expires_in ?? 3600) };
  return fcmAccess.token;
}

type SendResult = "sent" | "invalid" | "error";

async function sendFcm(sa: ServiceAccount, token: string, m: Built): Promise<SendResult> {
  const access = await fcmAccessToken(sa);
  // notification＋data：App 在背景／被關掉時由系統顯示（點了 expo-notifications 會收到 response）；
  // 在前景時交給 App（setNotificationHandler 決定改成 App 內橫幅）。
  // data.body 是 JSON 字串：expo-notifications 會把它解析成 content.data（Expo 的慣例，兩條路徑都一樣）。
  const message = {
    token,
    notification: { title: m.title, body: m.body },
    data: { ...m.data, title: m.title, message: m.body, body: JSON.stringify(m.data), channelId: m.channel, tag: m.tag },
    android: {
      priority: "HIGH",
      ttl: "43200s",
      collapse_key: m.tag,
      notification: {
        channel_id: m.channel,
        tag: m.tag,
        sound: "default",
        default_vibrate_timings: true,
        notification_priority: m.channel === "reminder" || m.channel === "recap" ? "PRIORITY_DEFAULT" : "PRIORITY_HIGH",
      },
    },
  };
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });
  if (res.ok) return "sent";
  const err = (await res.json().catch(() => ({}))) as {
    error?: { status?: string; message?: string; details?: { errorCode?: string }[] };
  };
  const code = err.error?.details?.find((d) => d.errorCode)?.errorCode ?? err.error?.status ?? "";
  if (res.status === 401) fcmAccess = null;
  if (res.status === 404 || code === "UNREGISTERED" || code === "SENDER_ID_MISMATCH") return "invalid";
  if (res.status === 400 && code === "INVALID_ARGUMENT" && /registration token/i.test(err.error?.message ?? "")) return "invalid";
  console.error("FCM 送出失敗", res.status, code, err.error?.message);
  return "error";
}

/* ───────────────────────── APNs（iOS，token-based .p8） ───────────────────────── */

interface ApnsConfig {
  key: string;
  keyId: string;
  teamId: string;
  bundleId: string;
  production: boolean;
}

let apnsCfg: ApnsConfig | null | undefined;
let apnsKey: CryptoKey | null = null;
let apnsJwt: { token: string; iat: number } | null = null;

function apnsConfig(): ApnsConfig | null {
  if (apnsCfg !== undefined) return apnsCfg;
  const key = env("APNS_KEY");
  const keyId = env("APNS_KEY_ID");
  const teamId = env("APNS_TEAM_ID");
  if (!key || !keyId || !teamId) return (apnsCfg = null);
  return (apnsCfg = {
    key: decodeSecret(key),
    keyId,
    teamId,
    bundleId: env("APNS_BUNDLE_ID") ?? "app.paipai.social",
    production: /^(1|true|yes|production)$/i.test(env("APNS_PRODUCTION") ?? ""),
  });
}

async function apnsToken(c: ApnsConfig): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  // Apple：同一個 token 20～60 分鐘內重複使用（太常換會被擋 TooManyProviderTokenUpdates）
  if (apnsJwt && now - apnsJwt.iat < 45 * 60) return apnsJwt.token;
  apnsKey ??= await crypto.subtle.importKey("pkcs8", pemToDer(c.key), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const token = await signJwt({ alg: "ES256", kid: c.keyId }, { iss: c.teamId, iat: now }, apnsKey, "ES256");
  apnsJwt = { token, iat: now };
  return token;
}

async function apnsSendOnce(c: ApnsConfig, production: boolean, token: string, m: Built) {
  const host = production ? "https://api.push.apple.com" : "https://api.sandbox.push.apple.com";
  const payload = {
    aps: { alert: { title: m.title, body: m.body }, sound: "default", "thread-id": m.channel },
    // expo-notifications（iOS）把遠端推播的 userInfo["body"] 當成 content.data
    body: m.data,
  };
  const res = await fetch(`${host}/3/device/${token}`, {
    method: "POST",
    headers: {
      authorization: `bearer ${await apnsToken(c)}`,
      "apns-topic": c.bundleId,
      "apns-push-type": "alert",
      "apns-priority": m.channel === "reminder" || m.channel === "recap" ? "5" : "10",
      "apns-expiration": String(Math.floor(Date.now() / 1000) + 12 * 3600),
      "apns-collapse-id": m.tag,
      "content-type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const reason = res.ok ? "" : (((await res.json().catch(() => ({}))) as { reason?: string }).reason ?? "");
  return { status: res.status, reason };
}

async function sendApns(c: ApnsConfig, token: string, m: Built): Promise<SendResult> {
  let r = await apnsSendOnce(c, c.production, token, m);
  if (r.status === 403 && /ProviderToken/.test(r.reason)) {
    apnsJwt = null;
    r = await apnsSendOnce(c, c.production, token, m);
  }
  // 開發版（Xcode 直接裝）的 token 只在 sandbox 有效、TestFlight／App Store 的只在正式環境有效：換一邊再試一次
  if (r.status === 400 && r.reason === "BadDeviceToken") r = await apnsSendOnce(c, !c.production, token, m);
  if (r.status === 200) return "sent";
  if (r.status === 410 || (r.status === 400 && (r.reason === "BadDeviceToken" || r.reason === "DeviceTokenNotForTopic"))) return "invalid";
  console.error("APNs 送出失敗", r.status, r.reason);
  return "error";
}

/* ───────────────────────── 主流程 ───────────────────────── */

Deno.serve(async (req) => {
  try {
    const cfg = await loadConfig();
    if (!cfg.push_secret || req.headers.get("x-push-secret") !== cfg.push_secret) return new Response("forbidden", { status: 403 });
    const payload = await req.json();
    let row: NotificationRow;
    let queued: Built | null = null;
    if (payload?.push_id) {
      // M4 推播佇列：資料庫已經決定要送（分類開關、勿擾、上限都檢查過），這裡只組文字
      const { data: q } = await supabase
        .from("push_queue")
        .select("id, user_id, category, topic, room_id, sender_id, params, count")
        .eq("id", payload.push_id)
        .maybeSingle();
      if (!q) return new Response("not found", { status: 404 });
      const qr = q as unknown as QueueRow;
      const [{ data: pref }, { data: rm }] = await Promise.all([
        supabase.from("push_prefs").select("locale").eq("user_id", qr.user_id).maybeSingle(),
        qr.room_id && !qr.params?.room_name
          ? supabase.from("rooms").select("name").eq("id", qr.room_id).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      if ((rm as { name?: string } | null)?.name) qr.params = { ...qr.params, room_name: (rm as { name: string }).name };
      const out = render(qr, ((pref as { locale?: string } | null)?.locale ?? null) as Locale | null);
      const data: Record<string, string> = { push_id: qr.id, kind: "push", topic: qr.topic, route: out.route, url: out.url, channel: out.channel };
      if (qr.room_id) data.room_id = qr.room_id;
      if (qr.sender_id) data.sender_id = qr.sender_id;
      queued = { ...out, data };
      row = { id: qr.id, room_id: qr.room_id ?? "", kind: "push", topic: qr.topic, body: out.body, sender_id: qr.sender_id, target_user_id: qr.user_id };
    } else if (payload?.friend_posted) {
      // 「朋友剛拍了」：資料庫直接送來內容（不寫進 notifications），見 m3_friend_posted
      const f = payload.friend_posted as {
        room_id: string; room_name: string | null; sender_id: string; target_user_id: string; body: string;
      };
      row = {
        id: crypto.randomUUID(), room_id: f.room_id, kind: "posted", topic: "friend_posted", body: f.body,
        sender_id: f.sender_id, target_user_id: f.target_user_id, rooms: { name: f.room_name ?? undefined },
      };
    } else {
      const { data: n } = await supabase
        .from("notifications")
        .select("id, room_id, kind, topic, body, sender_id, target_user_id, rooms(name)")
        .eq("id", payload?.notification_id)
        .single();
      if (!n) return new Response("not found", { status: 404 });
      row = n as unknown as NotificationRow;
    }

    const [{ data: subs }, { data: tokens }, { data: sender }, { data: target }] = await Promise.all([
      supabase.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", row.target_user_id),
      supabase.from("native_push_tokens").select("id, platform, token").eq("user_id", row.target_user_id),
      row.sender_id && !queued
        ? supabase.from("profiles").select("display_name").eq("id", row.sender_id).maybeSingle()
        : Promise.resolve({ data: null }),
      row.kind === "chat"
        ? supabase.from("profiles").select("display_name").eq("id", row.target_user_id).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    const m =
      queued ??
      build(row, (sender as { display_name?: string } | null)?.display_name ?? null, (target as { display_name?: string } | null)?.display_name ?? null);
    const result = { web: 0, android: 0, ios: 0, removed: 0, skipped: [] as string[] };

    // ── Web Push（網頁版）
    const webJobs = (subs ?? []).map(async (s) => {
      if (!webPushReady) return;
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title: m.title, body: m.body, url: m.url, tag: m.tag }),
          { TTL: 60 * 60 * 12 },
        );
        result.web++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        // 訂閱已失效（換手機、關掉通知）→ 刪掉
        if (status === 404 || status === 410) {
          await supabase.from("push_subscriptions").delete().eq("id", s.id);
          result.removed++;
        }
      }
    });
    if ((subs ?? []).length && !webPushReady) result.skipped.push("web（app_config 沒有 VAPID 金鑰）");

    // ── 原生（App）
    const fcm = fcmConfig();
    const apns = apnsConfig();
    const list = (tokens ?? []) as { id: string; platform: "android" | "ios"; token: string }[];
    if (list.some((t) => t.platform === "android") && !fcm) result.skipped.push("android（沒有 FCM_SERVICE_ACCOUNT）");
    if (list.some((t) => t.platform === "ios") && !apns) result.skipped.push("ios（沒有 APNS_KEY／APNS_KEY_ID／APNS_TEAM_ID）");
    const nativeJobs = list.map(async (t) => {
      let r: SendResult | null = null;
      try {
        if (t.platform === "android" && fcm) r = await sendFcm(fcm, t.token, m);
        else if (t.platform === "ios" && apns) r = await sendApns(apns, t.token, m);
      } catch (e) {
        console.error(`${t.platform} 送出例外`, String(e));
        r = "error";
      }
      if (r === "sent") result[t.platform]++;
      if (r === "invalid") {
        await supabase.from("native_push_tokens").delete().eq("id", t.id);
        result.removed++;
      }
    });

    await Promise.allSettled([...webJobs, ...nativeJobs]);
    return new Response(JSON.stringify(result), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(String(e), { status: 500 });
  }
});
