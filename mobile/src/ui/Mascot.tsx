import { memo, useEffect } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Ellipse, Circle, G, Path, Text as SvgText } from "react-native-svg";
import { palette } from "@/theme";
import { useT } from "@/i18n";

/**
 * 拍拍的主角：會拍手的小海豹（網頁版 src/components/brand/Mascot.tsx 的 react-native-svg 版）。
 * 形狀與網頁完全相同（viewBox 200×200）。動畫用 Reanimated 在 UI 執行緒跑：
 * 鰭各自是一層 SVG，繞「肩膀」旋轉；整隻上下輕輕晃。減少動態時全部靜止。
 *
 * mood：happy 笑眼（預設）、clap 拍手、wave 揮手、sleepy 打瞌睡、wow 驚喜
 */
export type MascotMood = "happy" | "clap" | "wave" | "sleepy" | "wow";

const C = {
  body: palette.sea400,
  fin: palette.sea500,
  belly: palette.sea50,
  shadow: palette.sea700,
  ink: palette.ink900,
  ink700: palette.ink700,
  blush: palette.coral400,
  spark: palette.sun400,
  zzz: palette.sea600,
};

export const Mascot = memo(function Mascot({ mood = "happy", size = 96, style }: { mood?: MascotMood; size?: number; style?: StyleProp<ViewStyle> }) {
  const { tr } = useT();
  const reduce = useReducedMotion();
  const animate = !reduce && (mood === "clap" || mood === "wave");
  const t = useSharedValue(0);
  const bob = useSharedValue(0);

  useEffect(() => {
    if (!animate) {
      cancelAnimation(t);
      cancelAnimation(bob);
      t.value = 0;
      bob.value = 0;
      return;
    }
    const half = mood === "clap" ? 250 : 450;
    t.value = withRepeat(withTiming(1, { duration: half, easing: Easing.inOut(Easing.quad) }), -1, true);
    bob.value = withRepeat(
      withSequence(withTiming(-3, { duration: 500, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 500, easing: Easing.inOut(Easing.sin) })),
      -1,
    );
    return () => {
      cancelAnimation(t);
      cancelAnimation(bob);
    };
  }, [animate, mood, t, bob]);

  const bobStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (bob.value * size) / 100 }] }));
  const leftFin = useAnimatedStyle(() =>
    mood === "clap"
      ? { transform: [{ translateX: ((-4 + 6 * t.value) * size) / 200 }, { rotate: `${-14 + 18 * t.value}deg` }] }
      : { transform: [{ rotate: "0deg" }] },
  );
  const rightFin = useAnimatedStyle(() =>
    mood === "clap"
      ? { transform: [{ translateX: ((4 - 6 * t.value) * size) / 200 }, { rotate: `${14 - 18 * t.value}deg` }] }
      : mood === "wave"
        ? { transform: [{ rotate: `${-12 + 26 * t.value}deg` }] }
        : { transform: [{ rotate: "0deg" }] },
  );
  const sparkStyle = useAnimatedStyle(() =>
    mood === "clap" ? { opacity: 0.3 + 0.7 * t.value, transform: [{ scale: 0.4 + 0.85 * t.value }] } : { opacity: 1 },
  );

  const layer = { width: size, height: size };

  return (
    <Animated.View style={[{ width: size, height: size }, bobStyle, style]} accessible accessibilityRole="image" accessibilityLabel={tr("common.paipai")}>
      <Svg viewBox="0 0 200 200" width={size} height={size} style={StyleSheet.absoluteFill}>
        <Ellipse cx="100" cy="184" rx="58" ry="8" fill={C.shadow} opacity={0.12} />
        <Path d="M146 166 C164 160 178 164 184 174 C172 174 162 176 154 180 Z" fill={C.fin} />
        <Path d="M100 28 C146 28 168 66 168 112 C168 156 140 180 100 180 C60 180 32 156 32 112 C32 66 54 28 100 28 Z" fill={C.body} />
        <Path d="M100 96 C130 96 146 118 146 142 C146 166 126 178 100 178 C74 178 54 166 54 142 C54 118 70 96 100 96 Z" fill={C.belly} />
        <Path d="M70 46 C80 38 94 35 104 36" stroke="#fff" strokeWidth={6} strokeLinecap="round" fill="none" opacity={0.45} />
        <Eyes mood={mood} />
        <Ellipse cx="58" cy="98" rx="11" ry="6.5" fill={C.blush} opacity={0.28} />
        <Ellipse cx="142" cy="98" rx="11" ry="6.5" fill={C.blush} opacity={0.28} />
        <Ellipse cx="100" cy="90" rx="9" ry="6" fill={C.ink} />
        <Ellipse cx="97" cy="88" rx="2.6" ry="1.6" fill="#fff" opacity={0.7} />
        {mood === "wow" ? (
          <Ellipse cx="100" cy="106" rx="6" ry="7" fill={C.ink} />
        ) : mood === "sleepy" ? (
          <Path d="M93 104 Q100 108 107 104" stroke={C.ink} strokeWidth={3} strokeLinecap="round" fill="none" />
        ) : (
          <Path d="M88 99 Q94 108 100 100 Q106 108 112 99" stroke={C.ink} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        )}
        <G fill={C.ink700} opacity={0.45}>
          <Circle cx="84" cy="94" r="1.6" />
          <Circle cx="80" cy="99" r="1.6" />
          <Circle cx="116" cy="94" r="1.6" />
          <Circle cx="120" cy="99" r="1.6" />
        </G>
        {mood === "sleepy" && (
          <G fill={C.zzz} fontWeight="800">
            <SvgText x="150" y="50" fontSize="20">
              z
            </SvgText>
            <SvgText x="164" y="34" fontSize="14">
              z
            </SvgText>
          </G>
        )}
        {mood === "wow" && (
          <G fill={C.spark}>
            <Path d="M160 36 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z" />
            <Path d="M40 40 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z" />
          </G>
        )}
      </Svg>

      {/* 左鰭：繞肩膀轉 */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transformOrigin: mood === "wave" ? "30% 66%" : "18% 58%" }, leftFin]}>
        <Svg viewBox="0 0 200 200" {...layer}>
          {mood === "wave" ? (
            <Path d="M58 128 C42 132 32 146 34 156 C46 156 60 146 66 136 Z" fill={C.fin} />
          ) : (
            <Path d="M36 116 C50 108 74 114 90 132 C82 145 56 148 38 138 Z" fill={C.fin} />
          )}
        </Svg>
      </Animated.View>
      {/* 右鰭（揮手時舉起來） */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transformOrigin: mood === "wave" ? "69% 58%" : "82% 58%" }, rightFin]}>
        <Svg viewBox="0 0 200 200" {...layer}>
          {mood === "wave" ? (
            <Path d="M142 120 C158 106 166 90 162 80 C150 84 140 100 136 114 Z" fill={C.fin} />
          ) : (
            <Path d="M164 116 C150 108 126 114 110 132 C118 145 144 148 162 138 Z" fill={C.fin} />
          )}
        </Svg>
      </Animated.View>
      {/* 拍手的小星星 */}
      {(mood === "clap" || mood === "happy") && (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transformOrigin: "50% 64%" }, sparkStyle]}>
          <Svg viewBox="0 0 200 200" {...layer}>
            <Path d="M100 118 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 Z" fill={C.spark} />
          </Svg>
        </Animated.View>
      )}
    </Animated.View>
  );
});

function Eyes({ mood }: { mood: MascotMood }) {
  if (mood === "sleepy") {
    return (
      <G stroke={C.ink} strokeWidth={4} strokeLinecap="round" fill="none">
        <Path d="M66 76 Q74 82 82 76" />
        <Path d="M118 76 Q126 82 134 76" />
      </G>
    );
  }
  if (mood === "happy" || mood === "clap") {
    return (
      <G stroke={C.ink} strokeWidth={5} strokeLinecap="round" fill="none">
        <Path d="M64 78 Q74 66 84 78" />
        <Path d="M116 78 Q126 66 136 78" />
      </G>
    );
  }
  const r = mood === "wow" ? 12 : 10.5;
  return (
    <G>
      <Ellipse cx="74" cy="74" rx={r} ry={r + 1.5} fill={C.ink} />
      <Ellipse cx="126" cy="74" rx={r} ry={r + 1.5} fill={C.ink} />
      <Circle cx="78" cy="69" r="3.8" fill="#fff" />
      <Circle cx="130" cy="69" r="3.8" fill="#fff" />
      <Circle cx="71" cy="79" r="1.8" fill="#fff" opacity={0.8} />
      <Circle cx="123" cy="79" r="1.8" fill="#fff" opacity={0.8} />
    </G>
  );
}

/** 品牌字：小海豹＋「拍拍」 */
export function Logo({ size = 32 }: { size?: number }) {
  const { tr } = useT();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Mascot size={size} />
      <Animated.Text style={{ fontSize: size * 0.62, fontWeight: "900", color: palette.sea600, letterSpacing: -0.5 }}>{tr("common.paipai")}</Animated.Text>
    </View>
  );
}
