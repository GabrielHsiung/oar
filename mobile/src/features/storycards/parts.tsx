/**
 * 故事卡的積木：全部用 u（畫布寬 / 360）排版，畫面和擷取出來的 1080×1920 圖一模一樣。
 * 動畫都是 entering（換卡時重新掛載就會再跑一次）；減少動態時 Reanimated 會直接顯示終點。
 */
import { memo, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import Animated, { FadeIn, FadeInDown, FadeInUp, ZoomIn } from "react-native-reanimated";
import { PhotoImage } from "@/features/social/PhotoImage";
import { CountUp } from "@/features/room/motion";
import { palette, tapes } from "@/theme";
import { Mascot, type MascotMood } from "@/ui/Mascot";
import { Text } from "@/ui/Text";

export const INK = palette.ink900;
// i18n-exempt: 品牌名稱（兩種語言都一樣）
const BRAND = "PAIPAI · 拍拍";
export const WHITE = palette.white;

/** 往上浮進來（第 i 個元素晚一點） */
export function Rise({ i = 0, children, style, from = "down" }: { i?: number; children: ReactNode; style?: StyleProp<ViewStyle>; from?: "down" | "up" | "fade" | "zoom" }) {
  const base = from === "up" ? FadeInUp : from === "fade" ? FadeIn : from === "zoom" ? ZoomIn : FadeInDown;
  return (
    <Animated.View entering={base.delay(120 + i * 140).duration(520)} style={style}>
      {children}
    </Animated.View>
  );
}

export function T({
  u,
  size,
  weight = "700",
  color = WHITE,
  align,
  children,
  lines,
  style,
  tabular,
}: {
  u: number;
  size: number;
  weight?: TextStyle["fontWeight"];
  color?: string;
  align?: "left" | "center" | "right";
  children: ReactNode;
  lines?: number;
  style?: StyleProp<TextStyle>;
  tabular?: boolean;
}) {
  return (
    <Text
      numberOfLines={lines}
      tabular={tabular}
      style={[{ fontSize: size * u, lineHeight: size * u * 1.28, fontWeight: weight, color, textAlign: align }, style]}
    >
      {children}
    </Text>
  );
}

export function Big({ u, value, size = 72, color = WHITE, suffix }: { u: number; value: number; size?: number; color?: string; suffix?: string }) {
  return (
    <CountUp
      value={value}
      suffix={suffix}
      style={{ fontSize: size * u, lineHeight: size * u * 1.15, fontWeight: "900", color, padding: 0, includeFontPadding: false, fontVariant: ["tabular-nums"] }}
    />
  );
}

/** 拍立得：白框、紙膠帶、微歪 */
export const Polaroid = memo(function Polaroid({
  u,
  photoRef,
  size,
  rotate = 0,
  caption,
  tape = 0,
  style,
}: {
  u: number;
  photoRef: string | null;
  size: number;
  rotate?: number;
  caption?: string;
  tape?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const pad = 8 * u;
  return (
    <View
      style={[
        {
          width: size * u + pad * 2,
          padding: pad,
          paddingBottom: caption ? pad * 0.6 : pad * 2.4,
          backgroundColor: "#fffdf8",
          borderRadius: 4 * u,
          transform: [{ rotate: `${rotate}deg` }],
          shadowColor: "#000",
          shadowOpacity: 0.25,
          shadowRadius: 10 * u,
          shadowOffset: { width: 0, height: 6 * u },
          elevation: 6,
        },
        style,
      ]}
    >
      <View style={{ width: size * u, height: size * u, borderRadius: 2 * u, overflow: "hidden", backgroundColor: palette.sand200 }}>
        {photoRef ? <PhotoImage photoRef={photoRef} style={StyleSheet.absoluteFill} priority="high" /> : <View style={[StyleSheet.absoluteFill, styles.noPhoto]}><Mascot mood="sleepy" size={size * u * 0.5} /></View>}
      </View>
      {caption ? (
        <Text numberOfLines={2} style={{ marginTop: 6 * u, fontSize: 12 * u, lineHeight: 16 * u, color: palette.ink700, fontWeight: "600", textAlign: "center" }}>
          {caption}
        </Text>
      ) : null}
      <View
        style={{
          position: "absolute",
          top: -7 * u,
          alignSelf: "center",
          left: (size * u + pad * 2) / 2 - 26 * u,
          width: 52 * u,
          height: 16 * u,
          borderRadius: 2,
          backgroundColor: tapes[tape % tapes.length],
          transform: [{ rotate: `${-rotate * 1.5 - 3}deg` }],
        }}
      />
    </View>
  );
});

/** 長條圖（每一條從底下長上來） */
export function Bars({
  u,
  values,
  height,
  color = WHITE,
  dim = "rgba(255,255,255,0.22)",
  highlight,
}: {
  u: number;
  values: number[];
  height: number;
  color?: string;
  dim?: string;
  /** 這幾格用亮色（其他淡一點） */
  highlight?: (i: number) => boolean;
}) {
  const max = Math.max(1, ...values);
  const gap = values.length > 20 ? 2 * u : 5 * u;
  return (
    <View style={{ height: height * u, flexDirection: "row", alignItems: "flex-end", gap }}>
      {values.map((v, i) => {
        const h = v > 0 ? Math.max(4 * u, (v / max) * height * u) : 3 * u;
        return (
          <Animated.View
            key={i}
            entering={FadeInUp.delay(200 + i * (values.length > 20 ? 18 : 60)).duration(420)}
            style={{ flex: 1, height: h, borderRadius: 4 * u, backgroundColor: v > 0 && (!highlight || highlight(i)) ? color : dim }}
          />
        );
      })}
    </View>
  );
}

export function Seal({ u, mood = "clap", size = 88, style }: { u: number; mood?: MascotMood; size?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View pointerEvents="none" style={style}>
      <Mascot mood={mood} size={size * u} />
    </View>
  );
}

/** 卡片底下的「拍拍 Paipai」浮水印（分享出去的圖看得出來是哪裡來的） */
export function Brand({ u, color = "rgba(255,255,255,0.8)" }: { u: number; color?: string }) {
  return (
    <View style={{ position: "absolute", bottom: 18 * u, left: 0, right: 0, alignItems: "center" }}>
      <Text style={{ fontSize: 12 * u, lineHeight: 16 * u, letterSpacing: 2 * u, fontWeight: "800", color }}>{BRAND}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  noPhoto: { alignItems: "center", justifyContent: "center" },
});
