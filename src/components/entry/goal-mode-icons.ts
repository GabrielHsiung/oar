import { CircleOff, User, UserPlus, Users, type LucideIcon } from "lucide-react";
import type { Tone } from "@/components/ui/App";
import type { GoalMode } from "@/lib/types";

/** 目標模式對應的圖示與色調 */
export const GOAL_MODE_ICONS: Record<GoalMode, { icon: LucideIcon; tone: Tone }> = {
  total: { icon: Users, tone: "sea" },
  per_member: { icon: UserPlus, tone: "leaf" },
  individual: { icon: User, tone: "sun" },
  none: { icon: CircleOff, tone: "sand" },
};
