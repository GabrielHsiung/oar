/**
 * 免費版／拍拍 Plus：所有「哪個方案可以做什麼」都寫在這一個檔案。
 * 伺服器端的同一套數字在 supabase/migrations/20261209020000_v12_plans.sql（plan_limit），改這裡要一起改那裡。
 *
 * 原則：免費版要好用、完整；Plus 是「更多、更漂亮、更細」，不是把基本功能鎖起來。
 */
import { coreLocale, coreMessages, fill, type CoreLocale } from "./i18n";
import type { PrototypeState, Profile } from "./types";

export type PlanId = "free" | "plus";

export interface PlanLimits {
  /** 同時參加的進行中旅程數 */
  maxActiveRooms: number;
  /** 自己開的房間，人數上限最多能設多少 */
  maxMembers: number;
  /** 特別房間主題 */
  premiumThemes: boolean;
  /** 特別表情回應包 */
  premiumReactions: boolean;
  /** 特別頭像框／個人圖示 */
  premiumAvatars: boolean;
  /** 我的相框：所有人看到我的照片都會套上（src/lib/frames.ts） */
  photoFrames: boolean;
  /** 進階設定（每日計畫匯入、番茄鐘自訂、回顧小測驗出題…之後決定要鎖哪些就打開這裡） */
  advancedSettings: boolean;
}

export const PLANS: Record<PlanId, { name: string; limits: PlanLimits }> = {
  free: {
    name: "免費版",
    limits: {
      maxActiveRooms: 5,
      maxMembers: 8,
      premiumThemes: false,
      premiumReactions: false,
      premiumAvatars: false,
      photoFrames: false,
      advancedSettings: false,
    },
  },
  plus: {
    name: "拍拍 Plus",
    limits: {
      maxActiveRooms: 50,
      maxMembers: 50,
      premiumThemes: true,
      premiumReactions: true,
      premiumAvatars: true,
      photoFrames: true,
      advancedSettings: true,
    },
  },
};

/** Plus 頁顯示的賣點（照順序） */
export const PLUS_PERKS: { emoji: string; title: string; detail: string }[] = [
  { emoji: "⛵", title: "同時參加更多旅程", detail: "免費版 5 個，Plus 最多 50 個" },
  { emoji: "👥", title: "更大的房間", detail: "房間人數上限從 8 人提高到 50 人" },
  { emoji: "🌌", title: "特別房間主題", detail: "極光、櫻花、星空…整個房間換上專屬畫面" },
  { emoji: "🖼️", title: "我的相框", detail: "拍立得、底片、金箔…朋友看到你的每張照片都會套上" },
  { emoji: "✨", title: "特別表情與頭像框", detail: "限定表情回應、個人頭像框（陸續推出）" },
  { emoji: "🍅", title: "番茄鐘與回顧小測驗", detail: "專注、休息自動輪替；房主出題大家答" },
  { emoji: "🗓️", title: "更彈性的計畫", detail: "每週不同天做不同事、自訂單位、里程碑清單" },
  { emoji: "🌍", title: "公開房與照片封面", detail: "讓想加入的人申請進來；用自己的照片當房間封面" },
];

/** 方案名稱（依語言）：「免費版」「拍拍 Plus」 */
export function planName(id: PlanId, locale: CoreLocale = coreLocale()): string {
  return coreMessages(locale).plans[id];
}

/** Plus 頁顯示的賣點（依語言；PLUS_PERKS 是繁體中文原文） */
export function plusPerks(locale: CoreLocale = coreLocale()): { emoji: string; title: string; detail: string }[] {
  return coreMessages(locale).plans.perks;
}

/** 這個人現在的方案（過期的 Plus 視為免費） */
export function planOf(profile: Pick<Profile, "plan" | "planUntil"> | null | undefined, now = Date.now()): PlanId {
  if (!profile || profile.plan !== "plus") return "free";
  if (profile.planUntil && new Date(profile.planUntil).getTime() <= now) return "free";
  return "plus";
}

export function limitsOf(profile: Pick<Profile, "plan" | "planUntil"> | null | undefined): PlanLimits {
  return PLANS[planOf(profile)].limits;
}

export function myPlan(s: PrototypeState): PlanId {
  return planOf(s.profiles.find((p) => p.id === s.currentUserId));
}

export function myLimits(s: PrototypeState): PlanLimits {
  return PLANS[myPlan(s)].limits;
}

/** 我現在參加中的進行中旅程數（封存的也算，跟伺服器一致） */
export function activeRoomCount(s: PrototypeState, userId: string = s.currentUserId): number {
  const ids = new Set(s.members.filter((m) => m.userId === userId).map((m) => m.roomId));
  return s.rooms.filter((r) => ids.has(r.id) && r.status === "active").length;
}

/** 還能不能再加入／建立一個旅程 */
export function canJoinAnotherRoom(s: PrototypeState): { ok: boolean; used: number; max: number } {
  const max = myLimits(s).maxActiveRooms;
  const used = activeRoomCount(s);
  return { ok: used < max, used, max };
}

export const ROOM_LIMIT_MESSAGE = (max: number, locale: CoreLocale = coreLocale()) => fill(coreMessages(locale).plans.roomLimit, { max });
