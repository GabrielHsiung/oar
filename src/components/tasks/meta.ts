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
