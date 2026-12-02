import { addDays, toDateKey, todayKey } from "@/lib/dates";
import type { ChatMessage } from "@/lib/types";

/** 訊息日期分隔：「今天」「昨天」「12 月 1 日」（跨年加年份） */
export function chatDayLabel(dayKey: string, now: Date = new Date()): string {
  const today = todayKey(now);
  if (dayKey === today) return "今天";
  if (dayKey === addDays(today, -1)) return "昨天";
  const [y, m, d] = dayKey.split("-").map(Number);
  const prefix = y === now.getFullYear() ? "" : `${y} 年 `;
  return `${prefix}${m} 月 ${d} 日`;
}

export interface ChatRow {
  message: ChatMessage;
  /** 這則訊息前要插入的日期分隔（null = 不用） */
  day: string | null;
  /** 同一人連續訊息的第一則（顯示頭像與名字） */
  first: boolean;
  /** 同一人連續訊息的最後一則（顯示時間） */
  last: boolean;
}

const GROUP_GAP_MS = 5 * 60_000;

/** 依日期分隔，並把同一人 5 分鐘內的連續訊息合併成一組 */
export function buildRows(messages: ChatMessage[]): ChatRow[] {
  const keys = messages.map((m) => toDateKey(new Date(m.createdAt)));
  const joined = (a: number, b: number) =>
    a >= 0 &&
    b < messages.length &&
    messages[a].userId === messages[b].userId &&
    keys[a] === keys[b] &&
    new Date(messages[b].createdAt).getTime() - new Date(messages[a].createdAt).getTime() < GROUP_GAP_MS;
  return messages.map((message, i) => ({
    message,
    day: i === 0 || keys[i] !== keys[i - 1] ? keys[i] : null,
    first: !joined(i - 1, i),
    last: !joined(i, i + 1),
  }));
}
