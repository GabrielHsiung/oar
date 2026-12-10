/**
 * 房間主題（拍拍 Plus）：和網頁 src/components/themes/themes.ts 同一份 id 與色階。
 * 原生版只換「主色」（按鈕、進度、分段指示條、膠帶），背景用主題的霧白。
 * 這裡是 App 唯一允許自訂色碼的地方（主題本來就是換一套顏色）。
 */
import { useMemo } from "react";
import type { Room } from "@paipai/core/types";
import { palette, tapes, useTheme } from "@/theme";
import { localized, tr } from "@/i18n";

export type ThemeId = "aurora" | "sakura" | "starry" | "ocean" | "sunset";

export interface RoomThemeDef {
  id: ThemeId;
  name: string;
  line: string;
  emoji: string;
  ramp: { 50: string; 100: string; 200: string; 300: string; 400: string; 500: string; 600: string; 700: string };
  mist: string;
  tape: string;
}

export const ROOM_THEMES: RoomThemeDef[] = localized(() => [
  {
    id: "aurora",
    name: tr("room.aurora"),
    line: tr("room.greenLightDriftingSlowlyAcross"),
    emoji: "🌌",
    ramp: { 50: "#ebfbf6", 100: "#d0f5ea", 200: "#a3e9d6", 300: "#68d5bb", 400: "#32bb9e", 500: "#139f86", 600: "#0d806d", 700: "#0d6558" },
    mist: "#f2f9f8",
    tape: "rgba(104,213,187,0.6)",
  },
  {
    id: "sakura",
    name: tr("room.cherryBlossoms"),
    line: tr("room.petalsFloatingDownOneBy"),
    emoji: "🌸",
    ramp: { 50: "#fff2f5", 100: "#ffe1e9", 200: "#ffc4d4", 300: "#ff9db8", 400: "#f6759a", 500: "#e0517c", 600: "#c13a64", 700: "#9c2d50" },
    mist: "#fdf6f8",
    tape: "rgba(255,157,184,0.6)",
  },
  {
    id: "starry",
    name: tr("room.starryNight"),
    line: tr("room.twinklingStarsAndTheOdd"),
    emoji: "✨",
    ramp: { 50: "#eff0ff", 100: "#e0e3ff", 200: "#c4c9ff", 300: "#a0a6fb", 400: "#7f81f1", 500: "#625fe0", 600: "#4f49c4", 700: "#3d389c" },
    mist: "#f5f5fd",
    tape: "rgba(160,166,251,0.6)",
  },
  {
    id: "ocean",
    name: tr("room.deepSea"),
    line: tr("room.sunlightStreamingIntoTheSea"),
    emoji: "🫧",
    ramp: { 50: "#e9f8fb", 100: "#cdeff5", 200: "#9edfea", 300: "#63c8da", 400: "#2caac2", 500: "#118ca6", 600: "#0c7088", 700: "#0b586c" },
    mist: "#f1f8fa",
    tape: "rgba(99,200,218,0.6)",
  },
  {
    id: "sunset",
    name: tr("room.sunset"),
    line: tr("room.warmLightAllAcrossThe"),
    emoji: "🌅",
    ramp: { 50: "#fff5ed", 100: "#ffe6d2", 200: "#ffcaa4", 300: "#ffa970", 400: "#f88a47", 500: "#e36a26", 600: "#c4521b", 700: "#9e4118" },
    mist: "#fdf7f2",
    tape: "rgba(255,169,112,0.6)",
  },
]);

export function getRoomTheme(id: string | null | undefined): RoomThemeDef | null {
  if (!id) return null;
  return ROOM_THEMES.find((t) => t.id === id) ?? null;
}

/** 房間裡用的主色（主題或一般天空藍） */
export interface RoomColors {
  primary: string;
  primaryStrong: string;
  soft: string;
  softer: string;
  light: string;
  bg: string;
  tape: string;
}

function hashIdx(id: string, n: number) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h) % n;
}

export function roomColorsOf(room: Pick<Room, "id" | "theme"> | null | undefined, bg: string): RoomColors {
  const t = getRoomTheme(room?.theme);
  if (t)
    return { primary: t.ramp[500], primaryStrong: t.ramp[600], soft: t.ramp[100], softer: t.ramp[50], light: t.ramp[300], bg: t.mist, tape: t.tape };
  return {
    primary: palette.sea500,
    primaryStrong: palette.sea600,
    soft: palette.sea100,
    softer: palette.sea50,
    light: palette.sea300,
    bg,
    tape: tapes[hashIdx(room?.id ?? "x", tapes.length)],
  };
}

export function useRoomColors(room: Pick<Room, "id" | "theme"> | null | undefined): RoomColors {
  const { c } = useTheme();
  return useMemo(() => roomColorsOf(room, c.bg), [room?.id, room?.theme, c.bg]); // eslint-disable-line react-hooks/exhaustive-deps
}
