import { Hash, ListTodo, PenLine, Timer, type LucideIcon } from "lucide-react";
import type { Tone } from "@/components/ui/App";
import type { TrackingType } from "@/lib/types";

/** 任務類型 → 圖示、顏色、短標籤 */
export const TYPE_ICON: Record<TrackingType, { icon: LucideIcon; tone: Tone; label: string }> = {
  time: { icon: Timer, tone: "sea", label: "時間" },
  quantity: { icon: Hash, tone: "sun", label: "數量" },
  checklist: { icon: ListTodo, tone: "leaf", label: "清單" },
  free: { icon: PenLine, tone: "coral", label: "自由" },
};

/** 累計型的動詞：「讀到第 56 頁」「做到第 30 題」（書本類單位用「讀」） */
export function reachVerb(unit: string): string {
  return ["頁", "章", "篇", "本", "節", "回"].includes(unit) ? "讀" : "做";
}
