/**
 * 旅程回顧（M4）對外介面。其他畫面（房間頁的「延長或結束旅程」、旅程成果、推播）用這個打開：
 *
 *   import { openJourneyReview } from "@/features/review";
 *   openJourneyReview(roomId);                  // 旅程結束了、還沒寫 → 先問最後感想，再看回顧
 *   openJourneyReview(roomId, { write: true }); // 直接打開寫（或修改）最後感想
 */
import { router, type Href } from "expo-router";

export function openJourneyReview(roomId: string, opts: { write?: boolean; replace?: boolean } = {}) {
  const href = (`/room/${roomId}/review${opts.write ? "?write=1" : ""}`) as Href;
  if (opts.replace) router.replace(href);
  else router.push(href);
}

export { useReflections, saveReflection, type Reflection } from "./reflections";
