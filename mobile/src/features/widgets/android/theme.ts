/**
 * 小工具的顏色（從 src/theme/tokens.ts 的 palette／light／dark 取值；react-native-android-widget
 * 只吃 #hex 或 rgba(r, g, b, a) 字串，所以在這裡寫成它要的型別）。
 */
import type { ColorProp } from "react-native-android-widget";
import { dark, light, palette } from "@/theme/tokens";

export interface WidgetColors {
  /** 小工具底（拍立得相紙） */
  paper: ColorProp;
  /** 照片還沒有時的底 */
  photoBg: ColorProp;
  text: ColorProp;
  textMuted: ColorProp;
  textFaint: ColorProp;
  line: ColorProp;
  primary: ColorProp;
  primarySoft: ColorProp;
  accent: ColorProp;
  accentSoft: ColorProp;
  onAccent: ColorProp;
  success: ColorProp;
  successSoft: ColorProp;
  /** 紙膠帶 */
  tape: ColorProp;
  /** 空狀態漸層 */
  skyFrom: ColorProp;
  skyTo: ColorProp;
}

const hex = (c: string) => c as `#${string}`;

export const widgetLight: WidgetColors = {
  paper: hex(light.paper),
  photoBg: hex(palette.sea50),
  text: hex(light.text),
  textMuted: hex(light.textMuted),
  textFaint: hex(palette.ink300),
  line: hex(light.line),
  primary: hex(light.primary),
  primarySoft: hex(light.primarySoft),
  accent: hex(light.accent),
  accentSoft: hex(light.accentSoft),
  onAccent: hex(light.onAccent),
  success: hex(light.success),
  successSoft: hex(light.successSoft),
  tape: "rgba(255, 204, 26, 0.7)",
  skyFrom: hex(palette.sea100),
  skyTo: hex(palette.sun100),
};

export const widgetDark: WidgetColors = {
  paper: hex(dark.paper),
  photoBg: hex(dark.surfaceMuted),
  text: hex(dark.text),
  textMuted: hex(dark.textMuted),
  textFaint: hex(dark.textFaint),
  line: hex(dark.line),
  primary: hex(dark.primary),
  primarySoft: hex(dark.primarySoft),
  accent: hex(dark.accent),
  accentSoft: hex(dark.accentSoft),
  onAccent: hex(dark.onAccent),
  success: hex(dark.success),
  successSoft: hex(dark.successSoft),
  tape: "rgba(255, 204, 26, 0.55)",
  skyFrom: hex(dark.primarySoft),
  skyTo: hex(dark.surface),
};
