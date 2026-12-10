/**
 * 語言檔的型別。繁體中文（zh-Hant）是原文：它的形狀就是 Messages，
 * 其他語言檔宣告成 `Messages`，少一個 key、多一個 key、型別不對 tsc 都會失敗。
 */

/** 單複數（CLDR 類別）。中文只需要 other；英文 one／other；日文 other；之後其他語言用得到的再填 */
export type Plural = { zero?: string; one?: string; two?: string; few?: string; many?: string; other: string };

/** 在原文語言檔裡標記「這是單複數」：`p("{count} 人")` */
export function p(other: string, forms: Omit<Plural, "other"> = {}): Plural {
  return { ...forms, other };
}

export type MessageTree = { [key: string]: string | Plural | MessageTree };

/** 所有葉節點的路徑："settings.language.title" */
export type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string | Plural ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type Params = Record<string, string | number | null | undefined>;
