// 拍拍 — push_queue 推播的文字（M4）：依 topic＋參數＋語言組出標題、內文、點了去哪、Android 頻道。
// 純函式（沒有網路、沒有 Deno API）：index.ts 用，也可以單獨測。
// 語氣：海豹吉祥物、輕鬆、不催促；同一類有幾種說法，依推播 id 固定挑一種（不會每次都一樣，也不會同一則重送時換字）。

export type Channel = "social" | "poke" | "reminder" | "friend_posted" | "recap" | "journey";
export type Locale = "zh-Hant" | "en";

export interface QueueRow {
  id: string;
  user_id: string;
  category: "interact" | "friends" | "streak" | "recap" | "journey";
  topic: string;
  room_id: string | null;
  sender_id: string | null;
  params: Record<string, unknown>;
  count: number;
}

export interface Rendered {
  title: string;
  body: string;
  route: string;
  url: string;
  channel: Channel;
  tag: string;
}

const CHANNEL_OF: Record<QueueRow["category"], Channel> = {
  interact: "social",
  friends: "friend_posted",
  streak: "reminder",
  recap: "recap",
  journey: "journey",
};

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}
const pick = <T>(id: string, list: T[]): T => list[hash(id) % list.length];

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const num = (v: unknown): number => (typeof v === "number" ? v : typeof v === "string" && v ? Number(v) || 0 : 0);

/** 「小美」「小美和阿明」「小美、阿明和另外 2 人」 */
function who(actors: string[], count: number, l: Locale): string {
  const names = actors.slice(0, 2);
  const fallback = l === "en" ? "A friend" : "夥伴";
  if (names.length === 0) return count > 1 ? (l === "en" ? `${count} friends` : `${count} 位夥伴`) : fallback;
  const others = Math.max(0, count - names.length);
  if (l === "en") {
    if (others > 0) return `${names.join(", ")} and ${others} other${others > 1 ? "s" : ""}`;
    return names.join(" and ");
  }
  if (others > 0) return `${names.join("、")}和另外 ${others} 人`;
  return names.join("和");
}

const CHEER: Record<string, [string, string]> = {
  cheer: ["為你加油！📣", "is cheering you on! 📣"],
  great: ["說你太棒了！✨", "says you're doing great! ✨"],
  keep_going: ["要你繼續保持！💪", "says keep going! 💪"],
  heart: ["送你一顆愛心 ❤️", "sent you a heart ❤️"],
};

const DIGEST_TITLES: Record<string, [string, string]> = {
  nudge: ["有人敲了你一下 👋", "Someone knocked on you 👋"],
  chat: ["聊天室新訊息 💬", "New chat messages 💬"],
  join_request: ["有人想加入 🙋", "Someone wants to join 🙋"],
  join_approved: ["加入申請通過 🎉", "You're in! 🎉"],
  join_rejected: ["加入申請結果", "About your join request"],
  quiz: ["房主出了小測驗 📝", "A new quiz is up 📝"],
};

export function render(q: QueueRow, locale: Locale | null): Rendered {
  const l: Locale = locale === "en" ? "en" : "zh-Hant";
  const en = l === "en";
  const p = q.params ?? {};
  const r = q.room_id;
  const room = str(p.room_name);
  const roomTag = room ? (en ? `[${room}] ` : `【${room}】`) : "";
  const actors = Array.isArray(p.actors) ? (p.actors as unknown[]).map(str).filter((x): x is string => !!x) : [];
  const w = who(actors, Math.max(q.count, actors.length, 1), l);
  const preview = str(p.preview);
  const days = num(p.days);
  const feedRoute = r ? `/feed?room=${r}` : "/feed";
  const feedUrl = r ? `/r/${r}` : "/";
  let title: string;
  let body: string;
  let route = "/";
  let url = "/";
  let channel = CHANNEL_OF[q.category] ?? "social";
  let tag = `${q.topic}-${r ?? q.user_id}`;

  switch (q.topic) {
    case "reaction": {
      const emoji = str(p.emoji) ?? "❤️";
      title = q.count > 1
        ? en ? `${w} reacted to your photo` : `${w}對你的照片按了表情`
        : en ? `${w} reacted ${emoji} to your photo` : `${w} 對你的照片按了 ${emoji}`;
      body = roomTag + pick(q.id, en
        ? ["Go see who's cheering 👀", "Your photo is getting love 🦭", "Tap to see the reactions"]
        : ["去看看大家的反應 👀", "你的照片被看見了 🦭", "點開看看是誰"]);
      route = feedRoute;
      url = feedUrl;
      tag = `react-${str(p.post_id) ?? r}`;
      break;
    }
    case "comment":
      title = en ? `${w} commented on your photo 💬` : `${w} 在你的照片留言 💬`;
      body = roomTag + (preview ?? (en ? "Tap to reply" : "點開回覆"));
      route = feedRoute;
      url = feedUrl;
      tag = `comment-${str(p.post_id) ?? r}`;
      break;
    case "comment_reply":
      title = en ? `${w} replied on a post you commented on` : `${w} 也回覆了你留言過的貼文`;
      body = roomTag + (preview ?? (en ? "Tap to see the thread" : "點開看看"));
      route = feedRoute;
      url = feedUrl;
      tag = `reply-${str(p.post_id) ?? r}`;
      break;
    case "cheer": {
      const c = CHEER[str(p.type) ?? "cheer"] ?? CHEER.cheer;
      title = q.count > 1 ? (en ? `${w} are cheering you on 📣` : `${w}在為你加油 📣`) : en ? `${w} ${c[1]}` : `${w} ${c[0]}`;
      body = roomTag + (en ? "Keep it up — the seal is proud 🦭" : "繼續加油，海豹以你為榮 🦭");
      route = feedRoute;
      url = feedUrl;
      break;
    }
    case "joined":
      title = en ? `${w} joined “${room ?? "your journey"}” ⛵` : `${w} 加入了「${room ?? "你的旅程"}」⛵`;
      body = pick(q.id, en ? ["Say hi and set off together!", "One more buddy on board 🦭"] : ["打聲招呼，一起出發吧！", "船上多了一位夥伴 🦭"]);
      route = r ? `/room/${r}` : "/rooms";
      url = feedUrl;
      tag = `joined-${r}`;
      break;
    case "reflection_shared":
      title = en ? `${w} wrote a final reflection for “${room ?? "the journey"}”` : `${w} 寫下了「${room ?? "旅程"}」的最後感想`;
      body = en ? "Read it, and leave yours too ✍️" : "去看看，也留下你的 ✍️";
      route = r ? `/room/${r}/review` : "/rooms";
      url = r ? `/r/${r}/summary` : "/";
      tag = `reflect-${r}`;
      break;
    case "ending_soon":
      title = en ? `“${room ?? "Your journey"}” ends in ${days || 2} days ⏳` : `「${room ?? "旅程"}」剩 ${days || 2} 天 ⏳`;
      body = pick(q.id, en
        ? ["Final stretch! The seal is waiting at the finish line 🦭", "A few more snaps and you're there 📸"]
        : ["最後衝刺！海豹在終點線等你 🦭", "再拍幾張就到站了 📸", "最後兩天，把這段路走完吧 ⛵"]);
      route = r ? `/room/${r}` : "/rooms";
      url = feedUrl;
      tag = `ending-${r}`;
      break;
    case "journey_ended":
      title = en ? `“${room ?? "Your journey"}” has arrived 🏁` : `「${room ?? "旅程"}」到站了 🏁`;
      body = en
        ? "Leave a final reflection — Paipai will put together your journey review ✨"
        : "寫下最後感想，拍拍幫你整理這段旅程的回顧 ✨";
      route = r ? `/room/${r}/review` : "/rooms";
      url = r ? `/r/${r}/summary` : "/";
      tag = `ended-${r}`;
      break;
    case "never_posted": {
      const day = num(p.day);
      const hasRoom = p.has_room === true || p.has_room === "true";
      title = day >= 3
        ? en ? "Your first photo is still waiting 📸" : "第一張照片還在等你 📸"
        : en ? "The seal is waiting for your first snap 🦭" : "海豹在等你的第一張照片 🦭";
      body = hasRoom
        ? pick(q.id, en
          ? ["Snap anything you're doing today — that's a check-in.", "One photo is all it takes to start."]
          : ["拍下今天正在做的事，就算打卡了。", "一張照片就是一個開始。"])
        : en ? "Start a journey or join a friend's with an invite code." : "開一段旅程，或用邀請碼加入朋友的。";
      route = "/";
      tag = "never-posted";
      break;
    }
    case "inactive": {
      const friend = str(p.friend_name);
      if (friend && room) {
        title = en ? `${friend} just posted in “${room}”` : `${friend} 最近在「${room}」拍了照`;
        body = en ? "Want to snap one too? The seal saved you a seat 🦭" : "你也來一張？海豹幫你留了位子 🦭";
        route = r ? `/?room=${r}` : "/";
      } else if (days >= 14) {
        title = en ? "Fresh starts count too 🌱" : "重新開始也很好 🌱";
        body = en ? "No pressure — one photo today and you're back." : "不用有壓力，今天一張就回來了。";
      } else if (days >= 7) {
        title = en ? "It's been a week 🦭" : "一週沒見了 🦭";
        body = pick(q.id, en ? ["The seal misses you. Snap a little moment?", "Whatever you did today counts."] : ["海豹有點想你，拍一個小瞬間吧？", "今天做的事，都算數。"]);
      } else {
        title = en ? "The seal misses you 🦭" : "海豹有點想你 🦭";
        body = pick(q.id, en ? ["Come back and snap one?", "A quick photo keeps the journey going."] : ["回來拍一張吧？", "一張照片，旅程就繼續了。"]);
      }
      if (!route || route === "/") route = r ? `/?room=${r}` : "/";
      tag = "inactive";
      break;
    }
    case "report":
      title = en ? "Something was reported 🚩" : "有內容被檢舉了 🚩";
      body =
        roomTag +
        (q.count > 1
          ? en ? `${q.count} reports — take a look and hide anything that doesn't belong.` : `有 ${q.count} 則檢舉，去看看要不要隱藏或移出成員。`
          : en ? "Take a look and hide it if it doesn't belong." : "去看看要不要隱藏，或把人移出房間。");
      route = r ? `/room/${r}` : "/";
      tag = `report-${r}`;
      break;
    case "streak_risk":
      title = en ? `🔥 Your ${days}-day streak is about to break` : `🔥 ${days} 天連續快斷了`;
      body = en
        ? `No snap in “${room ?? "your journey"}” yet today — one before bed keeps it going.`
        : `今天在「${room ?? "旅程"}」還沒拍，睡前來一張就續上了。`;
      route = r ? `/?room=${r}` : "/";
      url = r ? `/r/${r}/tasks` : "/";
      tag = "streak";
      break;
    case "weekly_recap":
    case "monthly_recap": {
      const monthly = q.topic === "monthly_recap";
      const checkIns = num(p.check_ins);
      const minutes = num(p.minutes);
      title = monthly ? (en ? "Your monthly recap is ready 🗓️" : "你的每月回顧好了 🗓️") : en ? "Your weekly recap is ready 🎞️" : "你的一週回顧好了 🎞️";
      body = en
        ? `${checkIns} check-in${checkIns === 1 ? "" : "s"}${minutes ? `, ${minutes} min` : ""} — come see your highlights.`
        : `打卡 ${checkIns} 次${minutes ? `、專注 ${minutes} 分鐘` : ""}，來看看你的高光時刻。`;
      route = `/recap?period=${monthly ? "month" : "week"}`;
      tag = q.topic;
      break;
    }
    case "quiet_digest": {
      const kind = str(p.kind) ?? "chat";
      const topic = str(p.topic);
      const key = topic ?? kind;
      if (q.count > 1) {
        title = en ? `${roomTag}${q.count} new updates` : `${roomTag}有 ${q.count} 則新動態`;
        body = en ? "Things got lively while you were resting 👀" : "你休息的時候大家很熱鬧，來看看 👀";
      } else {
        const t = DIGEST_TITLES[key] ?? DIGEST_TITLES.chat;
        title = en ? t[1] : t[0];
        body = roomTag + (str(p.body) ?? "");
      }
      route = kind === "chat" ? `/room/${r}?tab=chat` : kind === "nudge" && !topic ? `/?room=${r}` : topic === "join_request" ? `/room/${r}/settings` : `/room/${r}`;
      url = kind === "chat" ? `/r/${r}/chat` : feedUrl;
      channel = kind === "nudge" && !topic ? "poke" : "social";
      tag = `digest-${r}`;
      break;
    }
    default:
      title = en ? "Paipai" : "拍拍";
      body = roomTag + (str(p.body) ?? (en ? "Something new is waiting for you." : "有新東西在等你。"));
      route = r ? `/room/${r}` : "/";
  }
  return { title: title.slice(0, 120), body: body.slice(0, 300), route, url, channel, tag: tag.slice(0, 64) };
}
