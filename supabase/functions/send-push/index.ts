// 同航 OAR — 送出 Web Push
// 由資料庫 trigger（public.push_notification）透過 pg_net 呼叫：body = { notification_id }
// 用 header x-push-secret 驗證（值存在 public.app_config，只有伺服器讀得到）
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

let config: Record<string, string> | null = null;
async function loadConfig() {
  if (config) return config;
  const { data, error } = await supabase.from("app_config").select("key, value");
  if (error) throw error;
  config = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
  webpush.setVapidDetails(config.vapid_subject ?? "mailto:noreply@example.com", config.vapid_public, config.vapid_private);
  return config;
}

const TOPIC_TITLES: Record<string, string> = {
  join_request: "有人想加入 🙋",
  join_approved: "加入申請通過 🎉",
  join_rejected: "加入申請結果",
  quiz: "房主出了小測驗 📝",
};

const TITLES: Record<string, string> = {
  nudge: "有人敲了你一下 👋",
  started: "夥伴開始了 ⛵",
  done: "夥伴完成今天的目標 🎉",
  chat: "聊天室新訊息 💬",
};

Deno.serve(async (req) => {
  try {
    const cfg = await loadConfig();
    if (req.headers.get("x-push-secret") !== cfg.push_secret) return new Response("forbidden", { status: 403 });
    const { notification_id } = await req.json();
    const { data: n } = await supabase
      .from("notifications")
      .select("id, room_id, kind, topic, body, sender_id, target_user_id, rooms(name)")
      .eq("id", notification_id)
      .single();
    if (!n) return new Response("not found", { status: 404 });
    const { data: subs } = await supabase.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", n.target_user_id);
    // 申請人還不是成員，rooms(name) 讀得到（service role），但通知內容已經帶房名
    const roomName = (n as unknown as { rooms?: { name?: string } }).rooms?.name;
    const topic = (n as { topic?: string | null }).topic ?? null;
    const TOPIC_URLS: Record<string, string> = {
      join_request: `/r/${n.room_id}/settings#requests`,
      join_approved: `/r/${n.room_id}`,
      join_rejected: `/explore`,
      quiz: `/r/${n.room_id}/review`,
    };
    const payload = JSON.stringify({
      title: topic ? (TOPIC_TITLES[topic] ?? "同航 OAR") : n.kind === "nudge" && !n.sender_id ? "每日提醒 ⏰" : (TITLES[n.kind] ?? "同航 OAR"),
      body: topic ? n.body : roomName ? `【${roomName}】${n.body}` : n.body,
      url: topic ? TOPIC_URLS[topic] : n.kind === "chat" ? `/r/${n.room_id}/chat` : n.kind === "nudge" && !n.sender_id ? `/r/${n.room_id}/tasks` : `/r/${n.room_id}`,
      tag: `${n.room_id}-${topic ?? n.kind}`,
    });
    let sent = 0;
    for (const s of subs ?? []) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 12 });
        sent++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        // 訂閱已失效（換手機、關掉通知）→ 刪掉
        if (status === 404 || status === 410) await supabase.from("push_subscriptions").delete().eq("id", s.id);
      }
    }
    return new Response(JSON.stringify({ sent }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(String(e), { status: 500 });
  }
});
