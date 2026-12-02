import { twMerge } from "tailwind-merge";

/** 合併 className，略過 falsy 值；後面的 Tailwind class 會覆蓋前面衝突的 class */
export function cn(...parts: (string | false | null | undefined)[]): string {
  return twMerge(parts.filter(Boolean).join(" "));
}
