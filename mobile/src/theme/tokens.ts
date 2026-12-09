/**
 * 設計 token：數值對應網頁版 src/app/globals.css（天空藍＋陽光黃、淡天空白底、薄荷綠、蜜桃珊瑚）。
 * 規則和網頁一樣：元件裡不要寫任意色碼，一律從這裡拿。
 *
 * palette＝原始色階（兩種模式共用）；light／dark＝語意色（畫面用這個）。
 */
import { Platform } from "react-native";

export const palette = {
  sea50: "#eef8ff",
  sea100: "#d9efff",
  sea200: "#b6e0ff",
  sea300: "#84cbff",
  sea400: "#4cb0fb",
  sea500: "#1f95f2",
  sea600: "#1178d1",
  sea700: "#0f5fa6",
  sea900: "#0f2a44",

  sand50: "#f8fbfe",
  sand100: "#eef4fa",
  sand200: "#e2ebf4",
  sand300: "#cfdbe8",

  leaf50: "#ecfbf3",
  leaf100: "#d3f5e3",
  leaf300: "#8fe0b6",
  leaf500: "#22b573",
  leaf600: "#128a54",

  ink900: "#172331",
  ink700: "#394657",
  ink500: "#6a7789",
  ink300: "#b6c2cf",
  line: "#e3ebf3",
  mist: "#f5f9fd",

  coral100: "#ffe5e2",
  coral400: "#ff6b5e",
  coral700: "#c2372b",

  sun100: "#fff6cc",
  sun400: "#ffcc1a",
  sun700: "#8a6500",

  white: "#ffffff",
  black: "#000000",
} as const;

export interface ColorScheme {
  /** App 背景 */
  bg: string;
  /** 卡片、面板 */
  surface: string;
  /** 次要區塊、骨架 */
  surfaceMuted: string;
  /** 拍立得相紙 */
  paper: string;
  text: string;
  textMuted: string;
  textFaint: string;
  line: string;
  primary: string;
  primaryPressed: string;
  primarySoft: string;
  onPrimary: string;
  accent: string;
  accentSoft: string;
  onAccent: string;
  success: string;
  successSoft: string;
  danger: string;
  dangerSoft: string;
  /** 陰影顏色（帶一點藍） */
  shadow: string;
  /** 底部導覽的毛玻璃底色 */
  navBg: string;
  /** 格紙點點 */
  dot: string;
  /** 相機頁背景 */
  camera: string;
}

export const light: ColorScheme = {
  bg: palette.mist,
  surface: palette.white,
  surfaceMuted: palette.sand100,
  paper: "#fffdf8",
  text: palette.ink900,
  textMuted: palette.ink500,
  textFaint: palette.ink300,
  line: palette.line,
  primary: palette.sea500,
  primaryPressed: palette.sea600,
  primarySoft: palette.sea50,
  onPrimary: palette.white,
  accent: palette.sun400,
  accentSoft: palette.sun100,
  onAccent: palette.sun700,
  success: palette.leaf500,
  successSoft: palette.leaf50,
  danger: palette.coral400,
  dangerSoft: palette.coral100,
  shadow: "#143c6e",
  navBg: "rgba(255,255,255,0.86)",
  dot: palette.sand300,
  camera: "#0c1824",
};

/** 深色模式（先備好 token；M0 畫面都從語意色取值，所以自動支援） */
export const dark: ColorScheme = {
  bg: "#0b1622",
  surface: "#13212f",
  surfaceMuted: "#1a2b3c",
  paper: "#1c2a38",
  text: "#eef4fa",
  textMuted: "#9fb0c2",
  textFaint: "#5d6f82",
  line: "#22364a",
  primary: palette.sea400,
  primaryPressed: palette.sea500,
  primarySoft: "#12314d",
  onPrimary: palette.white,
  accent: palette.sun400,
  accentSoft: "#3a3110",
  onAccent: palette.sun400,
  success: palette.leaf300,
  successSoft: "#123526",
  danger: palette.coral400,
  dangerSoft: "#3d1d1a",
  shadow: palette.black,
  navBg: "rgba(19,33,47,0.86)",
  dot: "#22364a",
  camera: "#05090e",
};

/** 圓角（globals.css：xl 14、2xl 20、3xl 28、card 24） */
export const radii = {
  sm: 10,
  md: 14,
  lg: 20,
  card: 24,
  xl: 28,
  pill: 999,
} as const;

/** 間距：4 的倍數 */
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  page: 20,
} as const;

/**
 * 字級（網頁：頁標題 28 粗、區塊標題 15 半粗、內文 15、說明 13）。
 * 中文用系統字（iOS PingFang TC、Android Noto Sans CJK），粗細用 weight 表現。
 */
export const type = {
  display: { fontSize: 34, lineHeight: 40, fontWeight: "800" },
  title: { fontSize: 28, lineHeight: 34, fontWeight: "800" },
  headline: { fontSize: 20, lineHeight: 26, fontWeight: "700" },
  section: { fontSize: 15, lineHeight: 20, fontWeight: "700" },
  body: { fontSize: 16, lineHeight: 23, fontWeight: "400" },
  bodyStrong: { fontSize: 16, lineHeight: 23, fontWeight: "700" },
  callout: { fontSize: 15, lineHeight: 21, fontWeight: "500" },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: "500" },
  micro: { fontSize: 11, lineHeight: 14, fontWeight: "700" },
} as const;

export type TypeVariant = keyof typeof type;

/** 陰影：網頁的 shadow-card／float／press（Android 用 elevation 近似） */
export function shadow(level: "card" | "float" | "press", color: string) {
  const spec = {
    card: { y: 6, blur: 22, opacity: 0.08, elevation: 3 },
    float: { y: 14, blur: 36, opacity: 0.16, elevation: 10 },
    press: { y: 2, blur: 8, opacity: 0.06, elevation: 1 },
  }[level];
  return Platform.select({
    ios: { shadowColor: color, shadowOffset: { width: 0, height: spec.y }, shadowOpacity: spec.opacity, shadowRadius: spec.blur / 2 },
    default: { elevation: spec.elevation, shadowColor: color },
  });
}

// 動效（時間、曲線、彈簧）在 ./motion.ts

/** 拍立得膠帶顏色（依房間 id 固定） */
export const tapes = ["rgba(255,204,26,0.6)", "rgba(132,203,255,0.6)", "rgba(143,224,182,0.7)", "rgba(255,204,26,0.45)"] as const;

/** 頭像色調（對應網頁 Avatar tones） */
export const avatarTones = {
  sea: { bg: palette.sea100, fg: palette.sea700 },
  leaf: { bg: palette.leaf100, fg: palette.leaf600 },
  sun: { bg: palette.sun100, fg: palette.sun700 },
  coral: { bg: palette.coral100, fg: palette.coral700 },
  sand: { bg: palette.sand200, fg: palette.ink700 },
} as const;
