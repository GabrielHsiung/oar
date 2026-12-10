/**
 * 特別房間主題（拍拍 Plus）的展示卡：網頁 src/components/themes/themes.ts 的色階＋簡化插畫
 * （漸層天空＋幾顆點點／一道光），給 Plus 頁與相框預覽用。房間裡真正的主題外框由房間畫面負責。
 * 這是除了相框以外唯一允許自訂色碼的地方（主題本來就是一套顏色）。
 */
import { memo } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, Path } from "react-native-svg";
import { localized, tr, useLocale } from "@/i18n";

export type ThemeId = "aurora" | "sakura" | "starry" | "ocean" | "sunset";

export const SHOWCASE_THEMES: { id: ThemeId; name: string; line: string; sky: [string, string, string]; accent: string }[] = localized(() => [
  { id: "aurora", name: tr("plus.aurora"), line: tr("plus.greenLightDriftingSlowlyAcross"), sky: ["#0d2a3a", "#0d6558", "#68d5bb"], accent: "#a3e9d6" },
  { id: "sakura", name: tr("plus.cherryBlossoms"), line: tr("plus.petalsFloatingDownOneBy"), sky: ["#ffe1e9", "#ffc4d4", "#f6759a"], accent: "#ffffff" },
  { id: "starry", name: tr("plus.starryNight"), line: tr("plus.twinklingStarsAndTheOdd"), sky: ["#14123a", "#3d389c", "#7f81f1"], accent: "#e0e3ff" },
  { id: "ocean", name: tr("plus.deepSea"), line: tr("plus.sunlightStreamingIntoTheSea"), sky: ["#9edfea", "#118ca6", "#0b586c"], accent: "#e9f8fb" },
  { id: "sunset", name: tr("plus.sunset"), line: tr("plus.warmLightAllAcrossThe"), sky: ["#ffcaa4", "#f88a47", "#9e4118"], accent: "#fff5ed" },
]);

export function getShowcaseTheme(id: ThemeId) {
  return SHOWCASE_THEMES.find((t) => t.id === id) ?? SHOWCASE_THEMES[0];
}

/** 主題插畫（填滿容器） */
export const ThemeArt = memo(function ThemeArt({ theme, style }: { theme: ThemeId; style?: StyleProp<ViewStyle> }) {
  useLocale();
  const t = getShowcaseTheme(theme);
  return (
    <View style={[styles.fill, style]} pointerEvents="none">
      <LinearGradient colors={t.sky} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
      <Svg viewBox="0 0 100 125" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
        {theme === "aurora" && (
          <>
            <Path d="M-10 48 C 20 20, 45 60, 70 30 S 110 30, 115 22 L 115 40 C 90 50, 70 70, 45 52 S 5 60, -10 70 Z" fill={t.accent} opacity={0.35} />
            <Path d="M-10 62 C 25 40, 50 76, 80 48 S 112 50, 115 44 L 115 54 C 85 66, 60 84, 30 66 S 0 74, -10 80 Z" fill={t.accent} opacity={0.22} />
            {STARS.map(([x, y, r], i) => (
              <Circle key={i} cx={x} cy={y * 0.5} r={r * 0.8} fill="#fff" opacity={0.7} />
            ))}
          </>
        )}
        {theme === "sakura" &&
          PETALS.map(([x, y, s, rot], i) => <Path key={i} d={petal(x, y, s)} fill={i % 2 ? "#fff" : "#ff9db8"} opacity={0.85} transform={`rotate(${rot} ${x} ${y})`} />)}
        {theme === "starry" && (
          <>
            {STARS.map(([x, y, r], i) => (
              <Circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity={0.55 + (i % 3) * 0.15} />
            ))}
            <Path d="M70 18 L 92 8" stroke="#fff" strokeWidth={1.2} strokeLinecap="round" opacity={0.8} />
            <Circle cx={30} cy={98} r={22} fill="#e0e3ff" opacity={0.12} />
          </>
        )}
        {theme === "ocean" && (
          <>
            <Path d="M10 0 L 30 0 L 55 125 L 40 125 Z" fill="#fff" opacity={0.12} />
            <Path d="M55 0 L 68 0 L 85 125 L 72 125 Z" fill="#fff" opacity={0.08} />
            {BUBBLES.map(([x, y, r], i) => (
              <Circle key={i} cx={x} cy={y} r={r} stroke="#fff" strokeWidth={0.8} fill="rgba(255,255,255,0.15)" opacity={0.8} />
            ))}
          </>
        )}
        {theme === "sunset" && (
          <>
            <Circle cx={50} cy={78} r={22} fill="#fff5ed" opacity={0.85} />
            <Path d="M0 84 H100 V125 H0 Z" fill="#9e4118" opacity={0.55} />
            <Path d="M30 92 H70 M38 100 H62 M44 108 H56" stroke="#ffe6d2" strokeWidth={1.6} strokeLinecap="round" opacity={0.7} />
          </>
        )}
      </Svg>
    </View>
  );
});

const STARS: [number, number, number][] = [
  [12, 14, 1],
  [28, 30, 0.7],
  [44, 12, 1.2],
  [62, 36, 0.8],
  [80, 22, 1],
  [90, 52, 0.7],
  [18, 58, 0.9],
  [52, 64, 0.6],
  [74, 80, 1],
  [36, 88, 0.7],
];
const PETALS: [number, number, number, number][] = [
  [18, 20, 5, 20],
  [62, 14, 4, -30],
  [84, 40, 5, 50],
  [36, 52, 4, -10],
  [12, 86, 5, 70],
  [70, 76, 6, 15],
  [48, 104, 4, -45],
  [90, 110, 5, 30],
];
const BUBBLES: [number, number, number][] = [
  [20, 100, 3],
  [26, 84, 2],
  [24, 70, 1.4],
  [78, 108, 4],
  [72, 90, 2.4],
  [76, 74, 1.6],
];
function petal(x: number, y: number, s: number) {
  return `M${x} ${y - s} C ${x + s} ${y - s}, ${x + s} ${y + s * 0.6}, ${x} ${y + s} C ${x - s} ${y + s * 0.6}, ${x - s} ${y - s}, ${x} ${y - s} Z`;
}

const styles = StyleSheet.create({ fill: { overflow: "hidden" } });
