/**
 * 計時中的進度環：每分鐘繞一圈（秒針的感覺），頭上有一顆小亮點；暫停時停在當下的位置。
 * Reanimated animatedProps 直接改 SVG 的 strokeDashoffset（UI 執行緒）；減少動態時只顯示靜止的環。
 */
import { memo, useEffect, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { sessionElapsedSeconds } from "@paipai/core/selectors";
import type { TaskSession } from "@paipai/core/types";
import { palette } from "@/theme";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const MINUTE = 60_000;

export const ProgressRing = memo(function ProgressRing({
  session,
  offsetMs,
  size,
  stroke = 6,
  color = palette.white,
  track = "rgba(255,255,255,0.26)",
  children,
}: {
  session: TaskSession;
  offsetMs: number;
  size: number;
  stroke?: number;
  color?: string;
  track?: string;
  children?: ReactNode;
}) {
  const reduce = useReducedMotion();
  const running = session.status === "running";
  const p = useSharedValue(0);
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;

  useEffect(() => {
    const ms = (sessionElapsedSeconds(session, new Date(Date.now() + offsetMs)) * 1000) % MINUTE;
    cancelAnimation(p);
    p.value = ms / MINUTE;
    if (!running || reduce) return;
    p.value = withSequence(
      withTiming(1, { duration: MINUTE - ms, easing: Easing.linear }),
      withTiming(0, { duration: 0 }),
      withRepeat(withTiming(1, { duration: MINUTE, easing: Easing.linear }), -1, false),
    );
    return () => cancelAnimation(p);
  }, [running, reduce, session, offsetMs, p]);

  const props = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - p.value) }));
  const head = useAnimatedStyle(() => ({ transform: [{ rotate: `${p.value * 360}deg` }] }));

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={[StyleSheet.absoluteFill, { transform: [{ rotate: "-90deg" }] }]}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <AnimatedCircle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${len} ${len}`} animatedProps={props} fill="none" />
      </Svg>
      {/* 頭上的小亮點（跟著轉） */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, head]}>
        <View style={[styles.dot, { left: size / 2 - stroke, top: -stroke / 2, width: stroke * 2, height: stroke * 2, borderRadius: stroke, backgroundColor: palette.sun400 }]} />
      </Animated.View>
      {children}
    </View>
  );
});

const styles = StyleSheet.create({ dot: { position: "absolute", shadowColor: palette.sun400, shadowOpacity: 0.9, shadowRadius: 6, elevation: 3 } });
