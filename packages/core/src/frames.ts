/**
 * 我的相框（拍拍 Plus）：一個人只選一個，所有人看到他的照片都會套上。
 * - id 存在 profiles.frame（null＝不用）；伺服器只檢查「是不是 Plus」，清單以這裡為準。
 * - 畫法在 src/components/frames/PhotoFrame.tsx。
 * - Plus 過期：設定留著，但不再顯示（frameOf 會回傳 null），續訂後自動回來。
 */
import { coreLocale, coreMessages, type CoreLocale } from "./i18n";
import { planOf } from "./plans";
import type { Profile } from "./types";

export type FrameId = "polaroid" | "film" | "gold" | "sparkle" | "sticker" | "stamp";

export interface PhotoFrameInfo {
  id: FrameId;
  name: string;
  /** 一句話（挑相框時看到） */
  line: string;
  /** 底邊佔照片高度的幾 %（照片上貼底的小字要往上讓） */
  bottom: number;
}

export const FRAMES: PhotoFrameInfo[] = [
  { id: "polaroid", name: "拍立得", line: "米白相紙、底下留一條寫字的邊", bottom: 17 },
  { id: "film", name: "底片", line: "黑色片框和齒孔，像剛沖洗出來", bottom: 11 },
  { id: "gold", name: "金箔", line: "細細的金邊，四個角有小花飾", bottom: 5 },
  { id: "sparkle", name: "星光閃閃", line: "柔柔的光暈，角落有星星在眨眼", bottom: 2 },
  { id: "sticker", name: "貼紙邊", line: "白色貼紙邊，兩角貼著紙膠帶", bottom: 5 },
  { id: "stamp", name: "復古郵票", line: "齒孔郵票邊，蓋一個小郵戳", bottom: 7 },
];

export function isFrameId(v: unknown): v is FrameId {
  return typeof v === "string" && FRAMES.some((f) => f.id === v);
}

/** 相框清單（依語言；FRAMES 是繁體中文原文） */
export function framesFor(locale: CoreLocale = coreLocale()): PhotoFrameInfo[] {
  const t = coreMessages(locale).frames;
  return FRAMES.map((f) => ({ ...f, ...t[f.id] }));
}

export function getFrame(id: string | null | undefined, locale: CoreLocale = coreLocale()): PhotoFrameInfo | null {
  return framesFor(locale).find((f) => f.id === id) ?? null;
}

/** 這個人的照片現在要套哪個相框（不是 Plus、或不認得的 id＝不套） */
export function frameOf(profile: Pick<Profile, "plan" | "planUntil" | "frame"> | null | undefined): FrameId | null {
  if (!profile || !isFrameId(profile.frame)) return null;
  return planOf(profile) === "plus" ? profile.frame : null;
}
