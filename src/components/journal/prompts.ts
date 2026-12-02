import { CircleCheck, Lightbulb, MessageCircleHeart, Mountain, type LucideIcon } from "lucide-react";
import type { Tone } from "@/components/ui/App";

/** 書寫提示：圖示＋短標籤；text 是點下去帶入內容的句子 */
export interface JournalPrompt {
  icon: LucideIcon;
  label: string;
  text: string;
  tone: Tone;
}

export const JOURNAL_PROMPTS: JournalPrompt[] = [
  { icon: CircleCheck, label: "完成了什麼", text: "今天完成了什麼？", tone: "leaf" },
  { icon: Lightbulb, label: "新發現", text: "今天有什麼新的發現？", tone: "sun" },
  { icon: Mountain, label: "遇到困難", text: "今天遇到什麼困難？", tone: "sand" },
  { icon: MessageCircleHeart, label: "想留下的話", text: "有什麼想留下來的話？", tone: "coral" },
];
