/**
 * 特別房間主題（拍拍 Plus）。
 * - 主題 id 存在 rooms.theme（null＝一般）；伺服器只檢查「是不是 Plus」，id 清單以這裡為準。
 * - 每個主題：名稱、一句話、整套主色（覆蓋房間內的 sea-*／mist，所有按鈕、進度、底部導覽跟著換色）、
 *   橫幅插畫（ThemeArt.tsx）與輕微的動態（themes.css，減少動態時全部停住）。
 * - 這是全站唯一允許自訂色碼的地方：主題本來就是「換一套顏色」。
 */
import type { CSSProperties } from "react";

export type ThemeId = "aurora" | "sakura" | "starry" | "ocean" | "sunset";

export interface RoomTheme {
  id: ThemeId;
  name: string;
  /** 一句話（挑主題時看到） */
  line: string;
  /** 取代 sea-50…700 的主色階 */
  ramp: { 50: string; 100: string; 200: string; 300: string; 400: string; 500: string; 600: string; 700: string };
  /** 房間背景（取代 mist） */
  mist: string;
  /** 拍立得膠帶顏色 */
  tape: string;
}

export const THEMES: RoomTheme[] = [
  {
    id: "aurora",
    name: "極光",
    line: "夜空裡慢慢流動的綠光",
    ramp: { 50: "#ebfbf6", 100: "#d0f5ea", 200: "#a3e9d6", 300: "#68d5bb", 400: "#32bb9e", 500: "#139f86", 600: "#0d806d", 700: "#0d6558" },
    mist: "#f2f9f8",
    tape: "rgb(104 213 187 / 0.6)",
  },
  {
    id: "sakura",
    name: "櫻花",
    line: "花瓣一片一片飄下來",
    ramp: { 50: "#fff2f5", 100: "#ffe1e9", 200: "#ffc4d4", 300: "#ff9db8", 400: "#f6759a", 500: "#e0517c", 600: "#c13a64", 700: "#9c2d50" },
    mist: "#fdf6f8",
    tape: "rgb(255 157 184 / 0.6)",
  },
  {
    id: "starry",
    name: "星空",
    line: "星星眨眼，偶爾一顆流星",
    ramp: { 50: "#eff0ff", 100: "#e0e3ff", 200: "#c4c9ff", 300: "#a0a6fb", 400: "#7f81f1", 500: "#625fe0", 600: "#4f49c4", 700: "#3d389c" },
    mist: "#f5f5fd",
    tape: "rgb(160 166 251 / 0.6)",
  },
  {
    id: "ocean",
    name: "深海",
    line: "光線灑進海裡，泡泡往上冒",
    ramp: { 50: "#e9f8fb", 100: "#cdeff5", 200: "#9edfea", 300: "#63c8da", 400: "#2caac2", 500: "#118ca6", 600: "#0c7088", 700: "#0b586c" },
    mist: "#f1f8fa",
    tape: "rgb(99 200 218 / 0.6)",
  },
  {
    id: "sunset",
    name: "夕陽",
    line: "海面上一整片暖暖的光",
    ramp: { 50: "#fff5ed", 100: "#ffe6d2", 200: "#ffcaa4", 300: "#ffa970", 400: "#f88a47", 500: "#e36a26", 600: "#c4521b", 700: "#9e4118" },
    mist: "#fdf7f2",
    tape: "rgb(255 169 112 / 0.6)",
  },
];

export const isThemeId = (id: string | null | undefined): id is ThemeId => THEMES.some((t) => t.id === id);

export function getTheme(id: string | null | undefined): RoomTheme | null {
  if (!id) return null;
  return THEMES.find((t) => t.id === id) ?? null;
}

/** 房間外框用的 CSS 變數：覆蓋主色與背景，裡面所有 sea-*／mist 都跟著換 */
export function themeStyle(t: RoomTheme): CSSProperties {
  const v: Record<string, string> = { "--color-mist": t.mist };
  for (const [k, c] of Object.entries(t.ramp)) v[`--color-sea-${k}`] = c;
  return v as CSSProperties;
}
