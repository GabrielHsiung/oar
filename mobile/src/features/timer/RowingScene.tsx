/**
 * 計時中的動畫場景（網頁 src/components/timer/TimerScene.tsx「划船」的原生版）：
 * 天空、太陽、飄動的雲、兩層往後流的浪、上下起伏的小船，船上是拍拍海豹在划槳（身體前後擺、槳一前一後）。
 *
 * - 全部是 Reanimated（UI 執行緒）＋react-native-svg 的分層：每層是一張 240×120 viewBox 的 SVG，
 *   用 View 的 transform（transformOrigin＝轉軸）動，不在 JS 執行緒算任何東西。
 * - running=false（暫停）：停在當下的畫面；減少動態：完全靜止。
 * - 高度＝寬度／2（viewBox 240×120）。
 */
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
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Circle, Ellipse, Line, Path } from "react-native-svg";
import { palette } from "@/theme";
import { Mascot } from "@/ui/Mascot";

const VB_W = 240;
const VB_H = 120;

function wave(y: number, amp: number) {
  let d = `M0 ${y}`;
  for (let x = 0; x < 480; x += 40) d += ` q10 ${-amp} 20 0 t20 0`;
  return `${d} L480 120 L0 120 Z`;
}
const WAVE_BACK = wave(84, 5);
const WAVE_FRONT = wave(92, 6);

/** 0→1 一直循環（linear；alternate＝來回）。暫停後從目前的位置接著跑，不會跳 */
function useLoop(ms: number, running: boolean, alternate = false, easing: (t: number) => number = Easing.linear): SharedValue<number> {
  const reduce = useReducedMotion();
  const v = useSharedValue(0);
  useEffect(() => {
    if (!running || reduce) {
      cancelAnimation(v);
      return;
    }
    const cur = v.value;
    v.value = alternate
      ? withSequence(withTiming(0, { duration: Math.max(1, ms * cur), easing }), withRepeat(withTiming(1, { duration: ms, easing }), -1, true))
      : withSequence(withTiming(1, { duration: Math.max(1, ms * (1 - cur)), easing }), withTiming(0, { duration: 0 }), withRepeat(withTiming(1, { duration: ms, easing }), -1, false));
    return () => cancelAnimation(v);
  }, [running, reduce, ms, alternate, easing, v]);
  return v;
}

const SINE = Easing.inOut(Easing.sin);

export const RowingScene = memo(function RowingScene({
  width,
  running,
  sky = true,
  style,
}: {
  width: number;
  running: boolean;
  /** 畫太陽與雲（疊在相機上時可以關掉，只留海與船） */
  sky?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const k = width / VB_W;
  const height = VB_H * k;

  const back = useLoop(5000, running);
  const front = useLoop(3200, running);
  const bob = useLoop(1200, running, true, SINE);
  const row = useLoop(800, running, true, SINE);
  const cloud = useLoop(14000, running, true, SINE);

  const backStyle = useAnimatedStyle(() => ({ transform: [{ translateX: (-40 - 40 * back.value) * k }] }));
  const frontStyle = useAnimatedStyle(() => ({ transform: [{ translateX: (-80 + 40 * front.value) * k }] }));
  const bobStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (-3 * bob.value) * k }, { rotate: `${-2 + 4 * bob.value}deg` }] }));
  const rowerStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${-10 + 20 * row.value}deg` }] }));
  const oarStyle = useAnimatedStyle(() => ({ transform: [{ translateX: (-5 + 8 * row.value) * k }, { rotate: `${-12 + 26 * row.value}deg` }] }));
  const cloudStyle = useAnimatedStyle(() => ({ transform: [{ translateX: 18 * cloud.value * k }] }));

  const layer = { width, height };
  const vb = `0 0 ${VB_W} ${VB_H}`;
  const seal = 46 * k;

  return (
    <View style={[{ width, height, overflow: "hidden" }, style]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {sky && (
        <>
          <Svg viewBox={vb} {...layer} style={StyleSheet.absoluteFill}>
            <Circle cx="200" cy="28" r="12" fill={palette.sun400} opacity={0.9} />
          </Svg>
          <Animated.View style={[StyleSheet.absoluteFill, cloudStyle]}>
            <Svg viewBox={vb} {...layer}>
              <Path d="M30 30 a8 8 0 0 1 14 -5 a10 10 0 0 1 18 4 a6 6 0 0 1 0 12 h-30 a6 6 0 0 1 -2 -11 z" fill="#fff" opacity={0.6} />
            </Svg>
          </Animated.View>
        </>
      )}

      {/* 後面的浪（寬兩倍，往左流） */}
      <Animated.View style={[styles.wide, { width: width * 2, height }, backStyle]}>
        <Svg viewBox={`0 0 480 ${VB_H}`} width={width * 2} height={height}>
          <Path d={WAVE_BACK} fill={palette.sea300} opacity={0.6} />
        </Svg>
      </Animated.View>

      {/* 船（上下起伏，轉軸在船中間） */}
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: [120 * k, 84 * k, 0] }, bobStyle]}>
        {/* 槳（在海豹後面） */}
        <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: [140 * k, 76 * k, 0] }, oarStyle]}>
          <Svg viewBox={vb} {...layer}>
            <Line x1="124" y1="64" x2="174" y2="96" stroke={palette.sand300} strokeWidth={3.2} strokeLinecap="round" />
            <Ellipse cx="176" cy="98" rx="7" ry="3" transform="rotate(34 176 98)" fill={palette.sand300} />
          </Svg>
        </Animated.View>
        {/* 划船的海豹：身體前後擺（轉軸在屁股） */}
        <Animated.View style={[styles.seal, { left: (120 - 23) * k, top: (79 - 46) * k, width: seal, height: seal, transformOrigin: [seal / 2, seal * 0.92, 0] }, rowerStyle]}>
          <Mascot mood="happy" size={seal} />
        </Animated.View>
        {/* 船身 */}
        <Svg viewBox={vb} {...layer} style={StyleSheet.absoluteFill}>
          <Path d="M74 76 L166 76 Q160 92 142 94 L98 94 Q80 92 74 76 Z" fill={palette.coral400} />
          <Path d="M78 80 L162 80" stroke="#fff6ea" strokeWidth={2.5} strokeLinecap="round" opacity={0.85} />
        </Svg>
      </Animated.View>

      {/* 前面的浪（往右流，蓋住船底） */}
      <Animated.View style={[styles.wide, { width: width * 2, height }, frontStyle]}>
        <Svg viewBox={`0 0 480 ${VB_H}`} width={width * 2} height={height}>
          <Path d={WAVE_FRONT} fill={palette.sea200} opacity={0.92} />
        </Svg>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  wide: { position: "absolute", left: 0, top: 0 },
  seal: { position: "absolute" },
});
