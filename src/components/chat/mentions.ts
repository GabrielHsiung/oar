/**
 * 聊天 @提及
 * 訊息內容直接存 `@顯示名稱`；資料庫 trigger 用 position('@' || display_name in content) 判斷誰被提到。
 */
import type { Profile } from "@/lib/types";

export type MentionPart = { kind: "text"; text: string } | { kind: "mention"; text: string; userId: string };

/** 把訊息內容切成「一般文字」與「@成員」片段；名字長的優先比對（避免「小明」吃掉「小明月」） */
export function splitMentions(content: string, people: Pick<Profile, "id" | "displayName">[]): MentionPart[] {
  if (!content.includes("@") || people.length === 0) return [{ kind: "text", text: content }];
  const sorted = people.filter((p) => p.displayName).sort((a, b) => b.displayName.length - a.displayName.length);
  const parts: MentionPart[] = [];
  let buf = "";
  let i = 0;
  while (i < content.length) {
    if (content[i] === "@") {
      const hit = sorted.find((p) => content.startsWith(p.displayName, i + 1));
      if (hit) {
        if (buf) parts.push({ kind: "text", text: buf });
        buf = "";
        const text = `@${hit.displayName}`;
        parts.push({ kind: "mention", text, userId: hit.id });
        i += text.length;
        continue;
      }
    }
    buf += content[i];
    i += 1;
  }
  if (buf) parts.push({ kind: "text", text: buf });
  return parts;
}

/**
 * 游標前正在輸入的 @查詢：`@` 必須在開頭或空白之後，`@` 到游標之間不能有空白／換行。
 * 回傳 `@` 的位置與查詢字（不含 @）；沒有則 null。
 */
export function activeMentionQuery(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const at = before.lastIndexOf("@");
  if (at < 0) return null;
  if (at > 0 && !/\s/.test(before[at - 1])) return null;
  const query = before.slice(at + 1);
  if (/\s/.test(query) || query.length > 30) return null;
  return { start: at, query };
}

/** 以查詢字篩選成員（不分大小寫；開頭符合的排前面） */
export function filterMembers<T extends Pick<Profile, "displayName">>(people: T[], query: string): T[] {
  const q = query.toLowerCase();
  if (!q) return people;
  const starts: T[] = [];
  const contains: T[] = [];
  for (const p of people) {
    const n = p.displayName.toLowerCase();
    if (n.startsWith(q)) starts.push(p);
    else if (n.includes(q)) contains.push(p);
  }
  return [...starts, ...contains];
}
