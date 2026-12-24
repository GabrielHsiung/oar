/**
 * ⚠️ 假資料（Phase 1 UI Prototype 專用）
 * 這裡產生的房間、成員、紀錄全部是示範用，日期以「今天」為基準往回推，
 * 所以每次打開都像一段進行中的旅程。Phase 2 接上 Supabase 後，這個檔案只用於 Storybook/測試。
 */
import { addDays, todayKey } from "../dates";
import type {
  ActivityLog,
  AppNotification,
  ChecklistCheck,
  ChecklistItem,
  JoinRequest,
  JournalEntry,
  PostComment,
  Quiz,
  QuizAnswer,
  QuizQuestion,
  PostLike,
  PersonalGoal,
  Profile,
  PrototypeState,
  Reaction,
  Room,
  RoomMember,
  Task,
  TaskRecord,
  TaskSession,
} from "../types";

export const SEED_VERSION = 11;

/** 示範用的「照片」：方形漸層＋大表情符號的 SVG（不是真的照片，只為了讓動態看起來有內容） */
function demoPhoto(emoji: string, from: string, to: string, extra = ""): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="600" height="600" fill="url(#g)"/><circle cx="470" cy="120" r="70" fill="#fff" opacity=".18"/><circle cx="110" cy="500" r="120" fill="#fff" opacity=".12"/>${extra}<text x="300" y="360" font-size="230" text-anchor="middle">${emoji}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const DEMO_SHOTS: { emoji: string; from: string; to: string; caption: string; start?: { emoji: string; from: string; to: string; caption: string } }[] = [
  { emoji: "📖", from: "#fde68a", to: "#fca5a5", caption: "今天讀到第 20 章 ✨", start: { emoji: "☕️", from: "#fef3c7", to: "#d6bcfa", caption: "出發！先泡杯咖啡" } },
  { emoji: "🏃", from: "#a7f3d0", to: "#60a5fa", caption: "5 公里 done 🔥" },
  { emoji: "✍️", from: "#e9d5ff", to: "#f9a8d4", caption: "錯題整理完畢", start: { emoji: "📚", from: "#bfdbfe", to: "#c7d2fe", caption: "圖書館報到" } },
  { emoji: "🌅", from: "#fdba74", to: "#f472b6", caption: "早起靈修，天空好美" },
  { emoji: "💻", from: "#93c5fd", to: "#a5b4fc", caption: "首頁切版完成！", start: { emoji: "🎧", from: "#c4b5fd", to: "#93c5fd", caption: "戴上耳機開工" } },
  { emoji: "🙏", from: "#fef08a", to: "#fdba74", caption: "為大家禱告 🙌" },
  { emoji: "🧠", from: "#bbf7d0", to: "#fde68a", caption: "線代第三章 終於懂了" },
  { emoji: "🍵", from: "#d9f99d", to: "#99f6e4", caption: "讀累了喝杯茶" },
];


/** 假資料寫起來省略 v5 新欄位，最後再補上預設值 */
type SeedTask = Omit<Task, "scheduleDays" | "timesPerWeek" | "simpleCheck"> & Partial<Pick<Task, "scheduleDays" | "timesPerWeek" | "simpleCheck">>;
type SeedMember = Omit<RoomMember, "reminderTime" | "reminderTz" | "archivedAt"> & Partial<Pick<RoomMember, "reminderTime" | "reminderTz" | "archivedAt">>;
type SeedItem = Omit<ChecklistItem, "isDaily" | "planDate"> & Partial<Pick<ChecklistItem, "isDaily" | "planDate">>;
type SeedJournal = Omit<JournalEntry, "photo" | "taskId"> & Partial<Pick<JournalEntry, "photo" | "taskId">>;

/** 可重現的亂數，讓每次產生的假資料一樣 */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/** 某天某時刻的 ISO 時間 */
function at(date: string, hour: number, minute = 0): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d, hour, minute).toISOString();
}

export function createSeed(now: Date = new Date()): PrototypeState {
  const today = todayKey(now);
  const rand = rng(20261201);
  let seq = 0;
  const id = (p: string) => `${p}-${++seq}`;

  const ME = "u-me";
  const profiles: Profile[] = [
    { id: ME, displayName: "小安", avatarTone: "sea", avatarPhoto: null, bio: "一步一步，一起往前。" },
    // 小明是 Plus、用拍立得相框（示範「我的相框」別人看起來的樣子）
    { id: "u-ming", displayName: "小明", avatarTone: "leaf", avatarPhoto: null, bio: "", plan: "plus", frame: "polaroid" },
    { id: "u-hua", displayName: "小華", avatarTone: "sun", avatarPhoto: null, bio: "" },
    { id: "u-mei", displayName: "小美", avatarTone: "coral", avatarPhoto: null, bio: "" },
    { id: "u-zhe", displayName: "阿哲", avatarTone: "sand", avatarPhoto: null, bio: "" },
    { id: "u-lin", displayName: "小林", avatarTone: "leaf", avatarPhoto: null, bio: "剛開始讀聖經，想找人一起。" },
    { id: "u-yu", displayName: "阿宇", avatarTone: "sun", avatarPhoto: null, bio: "" },
    { id: "u-qing", displayName: "小晴", avatarTone: "coral", avatarPhoto: null, bio: "" },
  ];

  const rooms: Room[] = [];
  const members: SeedMember[] = [];
  const tasks: SeedTask[] = [];
  const personalGoals: PersonalGoal[] = [];
  const records: TaskRecord[] = [];
  const sessions: TaskSession[] = [];
  const checklistItems: SeedItem[] = [];
  const checklistChecks: ChecklistCheck[] = [];
  const journalEntries: SeedJournal[] = [];
  const reactions: Reaction[] = [];
  const activities: ActivityLog[] = [];

  const addMembers = (roomId: string, userIds: string[], start: string) => {
    userIds.forEach((userId, i) =>
      members.push({
        id: id("m"),
        roomId,
        userId,
        role: i === 0 ? "admin" : "member",
        joinedAt: at(addDays(start, i === 0 ? -2 : -1), 20 + i),
        restDates: [],
        notifyPrefs: { started: true, done: true, chat: true },
      }),
    );
  };

  /**
   * 為每位成員產生從 start 到昨天的紀錄。diligence = 每天有紀錄的機率。
   * todayDone：今天已完成的人；其餘今天沒有紀錄。
   */
  const fillDaily = (opts: {
    roomId: string;
    task: SeedTask;
    people: { userId: string; target: number; diligence: number }[];
    start: string;
    end: string;
    todayDone: string[];
    todayPartial?: Record<string, number>;
    hour: number;
  }) => {
    const { roomId, task, people, start, end, todayDone, todayPartial = {}, hour } = opts;
    for (let d = start; d <= end && d <= today; d = addDays(d, 1)) {
      for (const p of people) {
        const isToday = d === today;
        if (isToday && !todayDone.includes(p.userId) && !(p.userId in todayPartial)) continue;
        if (!isToday && rand() > p.diligence) continue;
        let value = isToday && p.userId in todayPartial
          ? todayPartial[p.userId]
          : Math.round(p.target * (0.85 + rand() * 0.5));
        if (task.trackingType === "quantity") value = Math.max(1, Math.round(value));
        // 時間型：一天拆成 1–2 段，展示「分段累積」
        const parts = task.trackingType === "time" && value > 25 && rand() > 0.5 ? 2 : 1;
        for (let k = 0; k < parts; k++) {
          const v = parts === 2 ? (k === 0 ? Math.round(value * 0.6) : value - Math.round(value * 0.6)) : value;
          const manual = task.trackingType === "time" && rand() > 0.85;
          records.push({
            id: id("r"),
            roomId,
            taskId: task.id,
            userId: p.userId,
            value: v,
            recordDate: d,
            note: "",
            photo: null,
            recordSource: task.trackingType === "time" ? (manual ? "manual" : "timer") : "input",
            createdAt: at(d, hour + k * 6 + Math.floor(rand() * 2), Math.floor(rand() * 59)),
          });
        }
      }
    }
  };

  /* ───────────── 房間 1：30 天讀經同行（時間型，進行中） ───────────── */
  {
    const start = addDays(today, -19);
    const end = addDays(start, 29);
    const roomId = "room-bible";
    rooms.push({
      id: roomId,
      name: "30 天讀經同行",
      description: "每天一起讀一點馬太福音，彼此提醒、彼此代禱。",
      cover: "book",
      coverPhoto: null,
      mission: "30 天一起讀完馬太福音，五個人合計累積 50 小時讀經。",
      motivation: "希望透過一起讀經，更認識耶穌，也建立穩定親近神的習慣。一個人常常讀兩天就停，所以想找夥伴一起。",
      hopedChange: "每天早上不再先滑手機，而是先安靜讀經；遇到難處時，想得起讀過的經文。",
      expectedOutcome: "完成馬太福音 28 章\n每人留下自己的閱讀心得\n建立旅程結束後也能持續的讀經習慣",
      startDate: start,
      endDate: end,
      endsOnGoal: false,
      goalMode: "total",
      goalType: "time",
      goalUnit: "分鐘",
      goalTarget: 3000,
      inviteCode: "SAIL28",
      visibility: "public",
      memberLimit: 8,
      status: "active",
      createdBy: ME,
      createdAt: at(addDays(start, -3), 21),
    });
    addMembers(roomId, [ME, "u-ming", "u-hua", "u-mei", "u-zhe"], start);
    members.find((m) => m.roomId === roomId && m.userId === "u-zhe")!.restDates.push(today);

    const tRead: SeedTask = {
      id: "task-bible-read",
      roomId,
      title: "每日讀經",
      description: "找一段安靜的時間讀經，可以分段累積。",
      trackingType: "time",
      targetValue: 20,
      targetPeriod: "daily",
      unit: "分鐘",
      countsTowardRoom: true,
      ownerId: null,
      inputMode: "amount",
      createdBy: ME,
      createdAt: at(addDays(start, -3), 21),
    };
    const tChapters: SeedTask = {
      id: "task-bible-chapters",
      roomId,
      title: "讀完的章數",
      description: "今天讀完幾章，就記幾章。",
      trackingType: "quantity",
      targetValue: 1,
      targetPeriod: "daily",
      unit: "章",
      countsTowardRoom: false,
      ownerId: null,
      inputMode: "amount",
      createdBy: ME,
      createdAt: at(addDays(start, -3), 21),
    };
    const tNote: SeedTask = {
      id: "task-bible-note",
      roomId,
      title: "今天的領受",
      description: "想到什麼就簡單記一句，不寫也沒關係。",
      trackingType: "free",
      targetValue: 0,
      targetPeriod: "daily",
      unit: "",
      countsTowardRoom: false,
      ownerId: null,
      inputMode: "amount",
      createdBy: ME,
      createdAt: at(addDays(start, -3), 21),
    };
    tasks.push(tRead, tChapters, tNote);
    // 我自己加的個人任務
    tasks.push({
      id: "task-bible-verse",
      roomId,
      title: "背一節金句",
      description: "只屬於我的小目標。",
      trackingType: "quantity",
      targetValue: 1,
      targetPeriod: "daily",
      unit: "節",
      countsTowardRoom: false,
      ownerId: ME,
      inputMode: "amount",
      createdBy: ME,
      createdAt: at(addDays(start, 2), 21),
    });
    for (let d = 2; d < 19; d++) {
      if (rand() > 0.6) continue;
      const day = addDays(start, d);
      records.push({ id: id("r"), roomId, taskId: "task-bible-verse", userId: ME, value: 1, recordDate: day, note: "", photo: null, recordSource: "input", createdAt: at(day, 22) });
    }

    const goals: Record<string, number> = { [ME]: 20, "u-ming": 30, "u-hua": 20, "u-mei": 15, "u-zhe": 20 };
    for (const [userId, targetValue] of Object.entries(goals)) {
      personalGoals.push({ id: id("pg"), roomId, taskId: tRead.id, userId, targetValue, active: true });
    }

    fillDaily({
      roomId,
      task: tRead,
      start,
      end,
      hour: 6,
      todayDone: ["u-hua"],
      todayPartial: { [ME]: 8 },
      people: [
        { userId: ME, target: 20, diligence: 0.88 },
        { userId: "u-ming", target: 30, diligence: 0.92 },
        { userId: "u-hua", target: 20, diligence: 0.95 },
        { userId: "u-mei", target: 15, diligence: 0.7 },
        { userId: "u-zhe", target: 20, diligence: 0.8 },
      ],
    });
    fillDaily({
      roomId,
      task: tChapters,
      start,
      end,
      hour: 7,
      todayDone: ["u-hua"],
      people: [
        { userId: ME, target: 1, diligence: 0.85 },
        { userId: "u-ming", target: 1.3, diligence: 0.9 },
        { userId: "u-hua", target: 1, diligence: 0.92 },
        { userId: "u-mei", target: 1, diligence: 0.65 },
        { userId: "u-zhe", target: 1, diligence: 0.75 },
      ],
    });

    // 小明正在讀經，已經 25 分鐘
    sessions.push({
      id: "session-ming",
      roomId,
      taskId: tRead.id,
      userId: "u-ming",
      startTime: new Date(now.getTime() - 25 * 60_000).toISOString(),
      resumedAt: new Date(now.getTime() - 25 * 60_000).toISOString(),
      accumulatedSeconds: 0,
      status: "running",
    });

    const j = (userId: string, daysAgo: number, content: string, visibility: "private" | "room", hour = 21) => {
      const d = addDays(today, -daysAgo);
      journalEntries.push({
        id: id("j"),
        roomId,
        userId,
        entryDate: d,
        content,
        visibility,
        createdAt: at(d, hour),
        updatedAt: at(d, hour),
      });
    };
    j("u-hua", 0, "今天讀到馬太福音 20 章，葡萄園的工人。先來後到都得一樣的工錢，突然覺得很安慰：不是看我做了多少，而是主人的慷慨。", "room", 7);
    j("u-ming", 1, "登山寶訓讀了三遍。『不要為明天憂慮』這句一直停在心裡，這週工作很亂，但今天比較平靜。", "room");
    j(ME, 1, "早上差點又先滑手機，還好有人在群組裡說他在讀了，就也打開了。", "private");
    j("u-mei", 2, "落後幾天，今天補讀了兩章。謝謝大家沒有催我，看到船還在往前就覺得可以再跟上。", "room");
    j(ME, 3, "讀到彼得走在水面上又沉下去，好像就是我自己：一開始很有信心，看到風浪就怕了。", "room");
    j("u-zhe", 4, "今天很累只讀了 10 分鐘，但有讀就好。", "room");
    j(ME, 6, "第一週結束。比想像中容易持續，關鍵是早上起床先做。", "private");
    j("u-hua", 8, "跟大家說：第 5 到第 7 章建議一次讀完，前後連起來很有感覺。", "room");

    const act = (userId: string, minutesAgo: number, activityType: ActivityLog["activityType"], metadata: ActivityLog["metadata"]) =>
      activities.push({
        id: id("a"),
        roomId,
        userId,
        activityType,
        metadata,
        createdAt: new Date(now.getTime() - minutesAgo * 60_000).toISOString(),
      });
    act("u-ming", 25, "task_started", { taskTitle: "每日讀經" });
    act("u-hua", 90, "journal_shared", { preview: "今天讀到馬太福音 20 章，葡萄園的工人。" });
    act("u-hua", 120, "task_completed", { taskTitle: "每日讀經", value: 22, unit: "分鐘" });
    act(ME, 180, "record_added", { taskTitle: "每日讀經", value: 8, unit: "分鐘" });
    act("u-zhe", 300, "rest_day", {});
    act("u-ming", 60 * 22, "task_completed", { taskTitle: "每日讀經", value: 34, unit: "分鐘" });
    act("u-mei", 60 * 46, "journal_shared", { preview: "落後幾天，今天補讀了兩章。" });
    act(ME, 60 * 24 * 9, "milestone", { percent: 25 });
    act(ME, 60 * 24 * 3, "milestone", { percent: 50 });

    reactions.push(
      { id: id("re"), roomId, senderId: "u-ming", targetUserId: "u-hua", relatedActivityId: activities[2].id, reactionType: "great", createdAt: new Date(now.getTime() - 100 * 60_000).toISOString() },
      { id: id("re"), roomId, senderId: "u-mei", targetUserId: "u-hua", relatedActivityId: activities[2].id, reactionType: "heart", createdAt: new Date(now.getTime() - 95 * 60_000).toISOString() },
      { id: id("re"), roomId, senderId: "u-hua", targetUserId: ME, relatedActivityId: activities[3].id, reactionType: "keep_going", createdAt: new Date(now.getTime() - 150 * 60_000).toISOString() },
    );
  }

  /* ───────────── 房間 2：研究所備考 90 天（時間型＋數量型） ───────────── */
  {
    const start = addDays(today, -40);
    const end = addDays(start, 89);
    const roomId = "room-exam";
    rooms.push({
      id: roomId,
      name: "研究所備考 90 天",
      description: "三個人一起準備研究所考試，互相盯進度。",
      cover: "pen",
      coverPhoto: null,
      mission: "90 天每個人照自己的節奏，每天讀到自己定的時數，一起把考古題刷完兩輪。",
      motivation: "一個人在家讀書很容易分心，想讓彼此知道「現在有人也在讀」。",
      hopedChange: "可以穩定專注三小時以上，考試那天心裡是踏實的。",
      expectedOutcome: "三人都完成兩輪考古題\n留下每週的讀書紀錄與錯題心得",
      startDate: start,
      endDate: end,
      endsOnGoal: false,
      goalMode: "individual",
      goalType: "time",
      goalUnit: "分鐘",
      goalTarget: 1,
      inviteCode: "EXAM90",
      visibility: "private",
      memberLimit: 6,
      status: "active",
      createdBy: "u-hua",
      createdAt: at(addDays(start, -2), 22),
    });
    addMembers(roomId, ["u-hua", ME, "u-zhe"], start);
    const tStudy: SeedTask = {
      id: "task-exam-study",
      roomId,
      title: "每日讀書",
      description: "早上、下午、晚上分段累積都可以。",
      trackingType: "time",
      targetValue: 180,
      targetPeriod: "daily",
      unit: "分鐘",
      countsTowardRoom: true,
      ownerId: null,
      inputMode: "amount",
      createdBy: "u-hua",
      createdAt: at(addDays(start, -2), 22),
    };
    const tQuiz: SeedTask = {
      id: "task-exam-quiz",
      roomId,
      title: "考古題",
      description: "每天至少 30 題。",
      trackingType: "quantity",
      targetValue: 30,
      targetPeriod: "daily",
      unit: "題",
      countsTowardRoom: false,
      ownerId: null,
      inputMode: "amount",
      createdBy: "u-hua",
      createdAt: at(addDays(start, -2), 22),
    };
    tasks.push(tStudy, tQuiz);
    // 累計型：輸入「讀到第幾頁」
    tasks.push({
      id: "task-exam-book",
      roomId,
      title: "原文書",
      description: "記錄讀到第幾頁。",
      trackingType: "quantity",
      targetValue: 15,
      targetPeriod: "daily",
      unit: "頁",
      countsTowardRoom: false,
      ownerId: ME,
      inputMode: "cumulative",
      createdBy: ME,
      createdAt: at(addDays(start, 1), 21),
    });
    for (let d = 1; d < 40; d++) {
      if (rand() > 0.75) continue;
      const day = addDays(start, d);
      records.push({ id: id("r"), roomId, taskId: "task-exam-book", userId: ME, value: 10 + Math.floor(rand() * 10), recordDate: day, note: "", photo: null, recordSource: "input", createdAt: at(day, 22) });
    }
    personalGoals.push(
      { id: id("pg"), roomId, taskId: tStudy.id, userId: ME, targetValue: 180, active: true },
      { id: id("pg"), roomId, taskId: tStudy.id, userId: "u-hua", targetValue: 240, active: true },
      { id: id("pg"), roomId, taskId: tStudy.id, userId: "u-zhe", targetValue: 150, active: true },
    );
    fillDaily({
      roomId,
      task: tStudy,
      start,
      end,
      hour: 9,
      todayDone: [],
      todayPartial: { [ME]: 95, "u-hua": 140 },
      people: [
        { userId: ME, target: 170, diligence: 0.82 },
        { userId: "u-hua", target: 230, diligence: 0.93 },
        { userId: "u-zhe", target: 140, diligence: 0.75 },
      ],
    });
    fillDaily({
      roomId,
      task: tQuiz,
      start,
      end,
      hour: 20,
      todayDone: [],
      todayPartial: { [ME]: 12 },
      people: [
        { userId: ME, target: 30, diligence: 0.8 },
        { userId: "u-hua", target: 35, diligence: 0.9 },
        { userId: "u-zhe", target: 25, diligence: 0.7 },
      ],
    });
    activities.push(
      { id: id("a"), roomId, userId: "u-hua", activityType: "record_added", metadata: { taskTitle: "每日讀書", value: 140, unit: "分鐘" }, createdAt: new Date(now.getTime() - 50 * 60_000).toISOString() },
      { id: id("a"), roomId, userId: ME, activityType: "record_added", metadata: { taskTitle: "考古題", value: 12, unit: "題" }, createdAt: new Date(now.getTime() - 130 * 60_000).toISOString() },
      { id: id("a"), roomId, userId: "u-hua", activityType: "milestone", metadata: { percent: 25 }, createdAt: new Date(now.getTime() - 9 * 86_400_000).toISOString() },
    );
    // v5：打勾型「運動」一週 3 天（我的個人任務）、平日的「每日讀書清單」
    tasks.push(
      {
        id: "task-exam-gym",
        roomId,
        title: "運動",
        description: "一週三天，動一動就打勾。",
        trackingType: "quantity",
        targetValue: 1,
        targetPeriod: "daily",
        unit: "次",
        countsTowardRoom: false,
        ownerId: ME,
        inputMode: "amount",
        timesPerWeek: 3,
        simpleCheck: true,
        createdBy: ME,
        createdAt: at(addDays(start, 1), 21),
      },
      {
        id: "task-exam-daily",
        roomId,
        title: "每日讀書清單",
        description: "平日三件小事，全部勾完就是今天完成。",
        trackingType: "checklist",
        targetValue: 0,
        targetPeriod: "daily",
        unit: "項",
        countsTowardRoom: false,
        ownerId: null,
        inputMode: "amount",
        scheduleDays: [1, 2, 3, 4, 5],
        createdBy: "u-hua",
        createdAt: at(addDays(start, -2), 22),
      },
    );
    for (let d = 1; d < 40; d++) {
      const day = addDays(start, d);
      if (day >= today || rand() > 0.45) continue;
      records.push({ id: id("r"), roomId, taskId: "task-exam-gym", userId: ME, value: 1, recordDate: day, note: "", photo: null, recordSource: "input", createdAt: at(day, 19) });
    }
    const dailyItems = ["背 30 個單字", "讀一篇論文摘要", "整理今天的錯題"].map((title, i) => {
      const item: SeedItem = { id: `c-exam-daily-${i}`, taskId: "task-exam-daily", userId: null, title, isCompleted: false, completedAt: null, completedBy: null, sortOrder: i, isDaily: true };
      checklistItems.push(item);
      return item;
    });
    for (let back = 0; back <= 9; back++) {
      const day = addDays(today, -back);
      const wd = new Date(day + "T12:00:00").getDay();
      if (wd === 0 || wd === 6) continue;
      for (const [userId, p] of [[ME, 0.97], ["u-hua", 0.9], ["u-zhe", 0.6]] as const) {
        dailyItems.forEach((it, i) => {
          if (back === 0 && (userId === ME ? i > 0 : userId === "u-zhe")) return;
          if (back > 0 && rand() > p) return;
          checklistChecks.push({ id: id("ck"), roomId, itemId: it.id, userId, checkDate: day });
        });
      }
    }
    journalEntries.push({
      id: id("j"),
      roomId,
      userId: "u-hua",
      entryDate: addDays(today, -1),
      content: "線性代數第三章的錯題整理完了，特徵值那幾題真的要多練。",
      visibility: "room",
      createdAt: at(addDays(today, -1), 22),
      updatedAt: at(addDays(today, -1), 22),
    });
  }

  /* ───────────── 房間 3：30 天完成個人網站（Checklist 里程碑） ───────────── */
  {
    const start = addDays(today, -10);
    const end = addDays(start, 29);
    const roomId = "room-web";
    rooms.push({
      id: roomId,
      name: "30 天完成個人網站",
      description: "兩個人各自做自己的作品集網站，一起趕進度。",
      cover: "code",
      coverPhoto: null,
      mission: "30 天內各自把個人作品集網站上線。",
      motivation: "一直說要做網站，拖了一整年。這次約好一起，月底一定上線。",
      hopedChange: "敢把自己的作品公開給別人看。",
      expectedOutcome: "兩個可以公開分享的網站網址\n記錄每個里程碑卡住的地方",
      startDate: start,
      endDate: end,
      endsOnGoal: true,
      goalMode: "total",
      goalType: "checklist",
      goalUnit: "個里程碑",
      goalTarget: 6,
      inviteCode: "WEB30X",
      visibility: "private",
      memberLimit: 4,
      status: "active",
      createdBy: "u-zhe",
      createdAt: at(addDays(start, -1), 23),
    });
    addMembers(roomId, ["u-zhe", ME], start);
    const tMilestone: SeedTask = {
      id: "task-web-milestones",
      roomId,
      title: "共同里程碑",
      description: "兩人一起推進的大目標。",
      trackingType: "checklist",
      targetValue: 6,
      targetPeriod: "total",
      unit: "項",
      countsTowardRoom: true,
      ownerId: null,
      inputMode: "amount",
      createdBy: "u-zhe",
      createdAt: at(addDays(start, -1), 23),
    };
    const tTodo: SeedTask = {
      id: "task-web-todo",
      roomId,
      title: "我的待辦",
      description: "自己這週要做的小事。",
      trackingType: "checklist",
      targetValue: 0,
      targetPeriod: "weekly",
      unit: "項",
      countsTowardRoom: false,
      ownerId: null,
      inputMode: "amount",
      createdBy: "u-zhe",
      createdAt: at(addDays(start, -1), 23),
    };
    const tWork: SeedTask = {
      id: "task-web-work",
      roomId,
      title: "動手做",
      description: "寫程式或設計的時間。",
      trackingType: "time",
      targetValue: 60,
      targetPeriod: "daily",
      unit: "分鐘",
      countsTowardRoom: false,
      ownerId: null,
      inputMode: "amount",
      createdBy: "u-zhe",
      createdAt: at(addDays(start, -1), 23),
    };
    tasks.push(tMilestone, tTodo, tWork);
    const milestones = ["確認網站架構與頁面", "完成設計稿", "完成首頁", "完成作品頁", "部署上線", "分享給朋友"];
    milestones.forEach((title, i) =>
      checklistItems.push({
        id: id("c"),
        taskId: tMilestone.id,
        userId: null,
        title,
        isCompleted: i < 3,
        completedAt: i < 3 ? at(addDays(start, 2 + i * 3), 22) : null,
        completedBy: i < 3 ? (i % 2 ? ME : "u-zhe") : null,
        sortOrder: i,
      }),
    );
    ["挑選字體", "寫自我介紹", "整理三個作品截圖", "買網域"].forEach((title, i) =>
      checklistItems.push({
        id: id("c"),
        taskId: tTodo.id,
        userId: ME,
        title,
        isCompleted: i < 2,
        completedAt: i < 2 ? at(addDays(today, -1 - i), 21) : null,
        completedBy: i < 2 ? ME : null,
        sortOrder: i,
      }),
    );
    fillDaily({
      roomId,
      task: tWork,
      start,
      end,
      hour: 20,
      todayDone: [],
      people: [
        { userId: ME, target: 60, diligence: 0.7 },
        { userId: "u-zhe", target: 80, diligence: 0.85 },
      ],
    });
    activities.push(
      { id: id("a"), roomId, userId: "u-zhe", activityType: "task_completed", metadata: { taskTitle: "完成首頁" }, createdAt: new Date(now.getTime() - 26 * 3_600_000).toISOString() },
      { id: id("a"), roomId, userId: "u-zhe", activityType: "milestone", metadata: { percent: 50 }, createdAt: new Date(now.getTime() - 26 * 3_600_000).toISOString() },
    );
  }

  /* ───────────── 房間 4：21 天運動同行（已結束，示範成果頁） ───────────── */
  {
    const end = addDays(today, -6);
    const start = addDays(end, -20);
    const roomId = "room-run";
    rooms.push({
      id: roomId,
      name: "21 天運動同行",
      description: "下班後一起動起來，跑步、重訓、散步都算。",
      cover: "run",
      coverPhoto: null,
      mission: "21 天三個人合計運動 2,200 分鐘。",
      motivation: "久坐太久，身體一直在提醒我們。想用三週把運動變成生活的一部分。",
      hopedChange: "不用靠意志力也會想出門動一動。",
      expectedOutcome: "每人至少運動 15 天\n留下每週的身體感受紀錄",
      startDate: start,
      endDate: end,
      endsOnGoal: false,
      goalMode: "total",
      goalType: "time",
      goalUnit: "分鐘",
      goalTarget: 2200,
      inviteCode: "RUN21G",
      visibility: "private",
      memberLimit: 6,
      status: "ended",
      createdBy: "u-mei",
      createdAt: at(addDays(start, -2), 21),
    });
    addMembers(roomId, ["u-mei", ME, "u-ming"], start);
    const tMove: SeedTask = {
      id: "task-run-move",
      roomId,
      title: "運動時間",
      description: "任何讓心跳變快的運動都算。",
      trackingType: "time",
      targetValue: 30,
      targetPeriod: "daily",
      unit: "分鐘",
      countsTowardRoom: true,
      ownerId: null,
      inputMode: "amount",
      createdBy: "u-mei",
      createdAt: at(addDays(start, -2), 21),
    };
    tasks.push(tMove);
    fillDaily({
      roomId,
      task: tMove,
      start,
      end,
      hour: 19,
      todayDone: [],
      people: [
        { userId: "u-mei", target: 35, diligence: 0.9 },
        { userId: ME, target: 30, diligence: 0.85 },
        { userId: "u-ming", target: 40, diligence: 0.8 },
      ],
    });
    const notes: [string, number, string][] = [
      ["u-mei", 20, "第一天跑了 2 公里就喘到不行，但很開心有人一起。"],
      [ME, 14, "這週第一次覺得「想去運動」而不是「該去運動」。"],
      ["u-ming", 9, "下雨改在家做重訓，記錄一下也算數。"],
      [ME, 20, "最後一天，比三週前多跑了一公里。謝謝兩位。"],
      ["u-mei", 20, "21 天完成！下一段旅程想挑戰 10K。"],
    ];
    for (const [userId, dayIdx, content] of notes) {
      const d = addDays(start, dayIdx);
      journalEntries.push({ id: id("j"), roomId, userId, entryDate: d, content, visibility: "room", createdAt: at(d, 22), updatedAt: at(d, 22) });
    }
    activities.push(
      { id: id("a"), roomId, userId: "u-mei", activityType: "journey_ended", metadata: {}, createdAt: at(end, 23) },
      { id: id("a"), roomId, userId: "u-mei", activityType: "milestone", metadata: { percent: 100 }, createdAt: at(addDays(end, -1), 21) },
    );
  }

  /* 聊天室（30 天讀經同行） */
  const chat: [string, number, string][] = [
    ["u-hua", 60 * 26, "明天開始讀第 20 章，有人要一起早上 6 點讀嗎？"],
    ["u-ming", 60 * 25, "+1，我 6:30 開始"],
    ["u-mei", 60 * 24, "我晚上讀，大家加油～"],
    [ME, 60 * 3, "早安！剛讀了 8 分鐘，晚上再補"],
    ["u-zhe", 60 * 2, "今天休息一天，明天補上 🙏"],
    ["u-ming", 30, "我開始讀囉"],
  ];
  const messages = chat.map(([userId, minutesAgo, content]) => ({
    id: id("msg"),
    roomId: "room-bible",
    userId,
    content,
    photo: null,
    createdAt: new Date(now.getTime() - minutesAgo * 60_000).toISOString(),
  }));
  const notifications: AppNotification[] = [
    { kind: "nudge" as const, sender: "u-hua", minutesAgo: 70, body: "敲敲～今天也一起加油！" },
    { kind: "started" as const, sender: "u-ming", minutesAgo: 25, body: "小明 開始了「每日讀經」" },
    { kind: "done" as const, sender: "u-hua", minutesAgo: 120, body: "小華 完成了今天的「每日讀經」" },
    { kind: "chat" as const, sender: "u-ming", minutesAgo: 30, body: "小明：我開始讀囉" },
  ].map((n) => ({
    id: id("n"),
    roomId: "room-bible",
    senderId: n.sender,
    targetUserId: ME,
    kind: n.kind,
    body: n.body,
    createdAt: new Date(now.getTime() - n.minutesAgo * 60_000).toISOString(),
    topic: null,
    readAt: null,
  }));

  /* ───────────── v6：探索用的公開房間（我不是成員）、加入申請、小測驗 ───────────── */
  const publicRoom = (o: { id: string; name: string; description: string; cover: Room["cover"]; mission: string; motivation: string; owner: string; people: string[]; daysAgo: number; length: number; unit: string; target: number; taskTitle: string; perDay: number }) => {
    const start = addDays(today, -o.daysAgo);
    rooms.push({
      id: o.id,
      name: o.name,
      description: o.description,
      cover: o.cover,
      coverPhoto: null,
      mission: o.mission,
      motivation: o.motivation,
      hopedChange: "",
      expectedOutcome: "",
      startDate: start,
      endDate: addDays(start, o.length - 1),
      endsOnGoal: false,
      goalMode: "individual",
      goalType: "time",
      goalUnit: o.unit,
      goalTarget: o.target,
      inviteCode: o.id.slice(-6).toUpperCase(),
      visibility: "public",
      memberLimit: 10,
      status: "active",
      createdBy: o.owner,
      createdAt: at(addDays(start, -1), 20),
    });
    addMembers(o.id, o.people, start);
    const t: SeedTask = {
      id: `task-${o.id}`,
      roomId: o.id,
      title: o.taskTitle,
      description: "",
      trackingType: "time",
      targetValue: o.perDay,
      targetPeriod: "daily",
      unit: "分鐘",
      countsTowardRoom: true,
      ownerId: null,
      inputMode: "amount",
      createdBy: o.owner,
      createdAt: at(addDays(start, -1), 20),
    };
    tasks.push(t);
    fillDaily({ roomId: o.id, task: t, start, end: addDays(start, o.length - 1), hour: 7, todayDone: [], people: o.people.map((userId) => ({ userId, target: o.perDay, diligence: 0.8 })) });
  };
  publicRoom({
    id: "room-morning",
    name: "晨讀 15 分鐘俱樂部",
    description: "每天早上讀 15 分鐘書，什麼書都可以。",
    cover: "book",
    mission: "一個月養成晨讀習慣，每人每天 15 分鐘。",
    motivation: "早上的腦袋最清楚，想把它留給書，而不是手機。",
    owner: "u-ming",
    people: ["u-ming", "u-qing", "u-yu"],
    daysAgo: 6,
    length: 30,
    unit: "分鐘",
    target: 1,
    taskTitle: "晨讀",
    perDay: 15,
  });
  publicRoom({
    id: "room-climb",
    name: "週末登山小隊",
    description: "平日練體力，週末一起爬郊山。",
    cover: "mountain",
    mission: "八週內一起完成 6 座台北郊山。",
    motivation: "想要有人約，才會真的出門。",
    owner: "u-mei",
    people: ["u-mei", "u-lin"],
    daysAgo: 3,
    length: 56,
    unit: "分鐘",
    target: 1,
    taskTitle: "體能訓練",
    perDay: 20,
  });
  const joinRequests: JoinRequest[] = [
    { id: id("jr"), roomId: "room-bible", userId: "u-lin", message: "剛開始讀聖經，想跟大家一起讀完馬太福音！", status: "pending", createdAt: new Date(now.getTime() - 90 * 60_000).toISOString(), decidedAt: null },
    { id: id("jr"), roomId: "room-bible", userId: "u-yu", message: "", status: "pending", createdAt: new Date(now.getTime() - 5 * 3_600_000).toISOString(), decidedAt: null },
  ];
  notifications.push({
    id: id("n"),
    roomId: "room-bible",
    senderId: null,
    targetUserId: ME,
    kind: "nudge",
    topic: "join_request",
    body: "小林 想加入「30 天讀經同行」：剛開始讀聖經，想跟大家一起讀完馬太福音！",
    createdAt: new Date(now.getTime() - 90 * 60_000).toISOString(),
    readAt: null,
  });

  const quizzes: Quiz[] = [];
  const quizQuestions: QuizQuestion[] = [];
  const quizAnswers: QuizAnswer[] = [];
  const addQuiz = (
    q: { roomId: string; title: string; description: string; by: string; hoursAgo: number },
    qs: { kind: "choice" | "text"; prompt: string; options?: string[]; correct?: number }[],
    answers: Record<string, (number | string)[]>,
  ) => {
    const quizId = id("quiz");
    const createdAt = new Date(now.getTime() - q.hoursAgo * 3_600_000).toISOString();
    quizzes.push({ id: quizId, roomId: q.roomId, title: q.title, description: q.description, closesOn: null, createdBy: q.by, createdAt });
    const ids = qs.map((x, i) => {
      const qid = id("qq");
      quizQuestions.push({ id: qid, quizId, roomId: q.roomId, kind: x.kind, prompt: x.prompt, options: x.options ?? [], sortOrder: i, correctIndex: x.kind === "choice" ? (x.correct ?? 0) : null });
      return qid;
    });
    for (const [userId, list] of Object.entries(answers)) {
      list.forEach((a, i) =>
        quizAnswers.push({ id: id("qa"), quizId, questionId: ids[i], roomId: q.roomId, userId, choice: typeof a === "number" ? a : null, text: typeof a === "string" ? a : "", createdAt }),
      );
    }
  };
  addQuiz(
    { roomId: "room-bible", title: "第二週回顧", description: "讀完 8–14 章，幾個小問題一起回顧。", by: ME, hoursAgo: 30 },
    [
      { kind: "choice", prompt: "彼得走在水面上，後來為什麼往下沉？", options: ["看見風浪就害怕", "船離太遠", "天太黑看不到"], correct: 0 },
      { kind: "choice", prompt: "五餅二魚的故事，最後收拾剩下的零碎裝了幾個籃子？", options: ["七個", "十二個", "五個"], correct: 1 },
      { kind: "text", prompt: "這週讀經最有感的一句話是什麼？為什麼？" },
    ],
    {
      "u-hua": [0, 1, "「你們不要怕」——這週工作壓力大，這句很安慰。"],
      "u-ming": [0, 0, "不要為明天憂慮。提醒我一次只過一天。"],
    },
  );
  addQuiz(
    { roomId: "room-exam", title: "線代第三章小測驗", description: "特徵值那章，三分鐘複習一下。", by: "u-hua", hoursAgo: 5 },
    [
      { kind: "choice", prompt: "矩陣 A 的特徵值 λ 滿足哪個式子？", options: ["det(A − λI) = 0", "A + λI = 0", "det(A) = λ"], correct: 0 },
      { kind: "choice", prompt: "2×2 矩陣的兩個特徵值相乘等於？", options: ["跡 (trace)", "行列式", "秩 (rank)"], correct: 1 },
      { kind: "text", prompt: "這章哪裡最卡？寫下來，下週一起討論。" },
    ],
    { "u-zhe": [0, 0, "對角化的條件還是不太懂。"] },
  );

  /* ───────────── v7：讀經房的「每日計畫」（每天讀的章節不同，像讀經 App 的計畫） ───────────── */
  {
    const bible = rooms.find((r) => r.id === "room-bible")!;
    const planTask: SeedTask = {
      id: "task-bible-plan",
      roomId: "room-bible",
      title: "讀經計畫",
      description: "每天的進度不一樣：先靈修，再讀當天的章節。",
      trackingType: "checklist",
      targetValue: 0,
      targetPeriod: "daily",
      unit: "項",
      countsTowardRoom: false,
      ownerId: null,
      inputMode: "amount",
      createdBy: ME,
      createdAt: at(addDays(bible.startDate, -1), 21),
    };
    tasks.push(planTask);
    checklistItems.push({ id: "c-plan-devo", taskId: planTask.id, userId: null, title: "靈修禱告", isCompleted: false, completedAt: null, completedBy: null, sortOrder: 0, isDaily: true, planDate: null });
    const days = Math.min(28, Math.max(1, Math.round((new Date(bible.endDate! + "T12:00:00").getTime() - new Date(bible.startDate + "T12:00:00").getTime()) / 86_400_000) + 1));
    for (let i = 0; i < days; i++) {
      const date = addDays(bible.startDate, i);
      const item: SeedItem = { id: `c-plan-${i}`, taskId: planTask.id, userId: null, title: `馬太福音 第 ${i + 1} 章`, isCompleted: false, completedAt: null, completedBy: null, sortOrder: i + 1, isDaily: true, planDate: date };
      checklistItems.push(item);
      if (date >= today) continue;
      for (const [userId, p] of [[ME, 0.82], ["u-hua", 0.95], ["u-ming", 0.75]] as const) {
        if (rand() > p) continue;
        checklistChecks.push({ id: id("ck"), roomId: "room-bible", itemId: item.id, userId, checkDate: date });
        checklistChecks.push({ id: id("ck"), roomId: "room-bible", itemId: "c-plan-devo", userId, checkDate: date });
      }
    }
  }

  /* ───────────── v8：最近幾天的紀錄帶上示範照片，讓「快門動態」有內容 ───────────── */
  {
    const recent = records
      .filter((r) => r.recordDate >= addDays(today, -3) && ["room-bible", "room-exam", "room-web"].includes(r.roomId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const seenUser = new Set<string>();
    let k = 0;
    for (const r of recent) {
      const key = `${r.userId}-${r.recordDate}-${r.roomId}`;
      if (seenUser.has(key) || k >= DEMO_SHOTS.length) continue;
      seenUser.add(key);
      const shot = DEMO_SHOTS[k++];
      r.photo = demoPhoto(shot.emoji, shot.from, shot.to);
      r.note = shot.caption;
      if (shot.start && r.recordSource === "timer") {
        r.startPhoto = demoPhoto(shot.start.emoji, shot.start.from, shot.start.to);
        r.startNote = shot.start.caption;
      }
    }
  }

  // 貼文互動：幾則日誌的愛心與留言
  const shared = journalEntries.filter((j) => j.roomId === "room-bible" && j.visibility === "room");
  const postLikes: PostLike[] = [];
  const postComments: PostComment[] = [];
  shared.forEach((j, i) => {
    ["u-ming", "u-hua", ME, "u-mei"].slice(0, 1 + (i % 4)).forEach((userId) => {
      if (userId !== j.userId) postLikes.push({ id: id("lk"), roomId: j.roomId, userId, targetKind: "journal", targetId: j.id, emoji: ["❤️", "🔥", "🙏", "👏"][(i + userId.length) % 4], createdAt: j.createdAt });
    });
  });
  if (shared[0]) {
    postComments.push(
      { id: id("cm"), roomId: "room-bible", userId: "u-ming", targetKind: "journal", targetId: shared[0].id, content: "這段我也好有感！", createdAt: new Date(now.getTime() - 40 * 60_000).toISOString() },
      { id: id("cm"), roomId: "room-bible", userId: ME, targetKind: "journal", targetId: shared[0].id, content: "主人的慷慨 🙏", createdAt: new Date(now.getTime() - 20 * 60_000).toISOString() },
    );
  }

  /* ───────────── M4：已結束的「21 天運動同行」— 我的第一張、中間、最後一張照片＋夥伴的表情（旅程回顧用） ───────────── */
  {
    const mine = records.filter((r) => r.roomId === "room-run" && r.userId === ME).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const shots: [number, string, string, string, string][] = [
      [0, "🥵", "#fecaca", "#fde68a", "第一天，跑 2 公里就喘到不行"],
      [Math.floor(mine.length / 2), "🏃", "#a7f3d0", "#60a5fa", "今天一路跑完沒有停下來！"],
      [mine.length - 1, "🏅", "#bfdbfe", "#fde68a", "最後一天，多跑了一公里"],
    ];
    shots.forEach(([i, emoji, from, to, note], k) => {
      const r = mine[i];
      if (!r) return;
      r.photo = demoPhoto(emoji, from, to);
      r.note = note;
      ["u-mei", "u-ming"].slice(0, k + 1 > 2 ? 2 : k + 1).forEach((userId, n) =>
        postLikes.push({ id: id("lk"), roomId: "room-run", userId, targetKind: "record", targetId: r.id, emoji: ["🔥", "👏"][n], createdAt: r.createdAt }),
      );
    });
    const last = mine[mine.length - 1];
    if (last) postComments.push({ id: id("cm"), roomId: "room-run", userId: "u-mei", targetKind: "record", targetId: last.id, content: "進步好多！下一段一起挑戰 10K", createdAt: last.createdAt });
  }

  return {
    version: SEED_VERSION,
    currentUserId: ME,
    profiles,
    rooms,
    missionRevisions: [
      {
        id: "rev-1",
        roomId: "room-bible",
        field: "mission",
        before: "30 天一起讀完馬太福音。",
        after: "30 天一起讀完馬太福音，五個人合計累積 50 小時讀經。",
        editedBy: ME,
        editedAt: at(addDays(today, -15), 22),
      },
    ],
    members: members.map((m) => ({ reminderTime: m.userId === ME && m.roomId === "room-bible" ? "21:00" : null, reminderTz: "Asia/Taipei", archivedAt: null, ...m })),
    tasks: tasks.map((t) => ({ scheduleDays: [], timesPerWeek: null, simpleCheck: false, ...t })),
    personalGoals,
    sessions,
    records,
    checklistItems: checklistItems.map((c) => ({ isDaily: false, planDate: null, ...c })),
    checklistChecks,
    journalEntries: journalEntries.map((j) => ({ photo: null, taskId: null, ...j })),
    reactions,
    activities,
    messages,
    notifications,
    postLikes,
    postComments,
    joinRequests,
    quizzes,
    quizQuestions,
    quizAnswers,
    blocks: [],
    reports: [],
    hiddenUserIds: [],
  };
}
