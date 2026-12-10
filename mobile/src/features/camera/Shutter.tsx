import { memo, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut, ZoomIn } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { Send } from "lucide-react-native";
import { palette, radii, shadow, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { MODE, type SnapMode } from "./destination";
import { useLocale, useT } from "@/i18n";

/**
 * 快門（docs/RN-UX.md §5.1）：84pt，外環顏色＝模式（出發黃／抵達珊瑚／打卡綠／分享藍），上方 6pt 模式小標。
 * 待機中心是海豹；拍完（預覽／文字模式）變成填滿模式色的「送出」紙飛機。按下 spring.press 縮到 0.9。
 * 觸感由呼叫端決定（拍照 Medium、送出看結果）。
 */
export const Shutter = memo(function Shutter({
  mode,
  composing,
  disabled,
  onPress,
}: {
  mode: SnapMode;
  composing: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const m = MODE[mode];
  const label = composing ? tr("camera.send", { label: m.label }) : m.label;
  return (
    <View style={styles.col}>
      <View style={[styles.tag, composing ? { backgroundColor: m.ring } : { backgroundColor: c.surface }, shadow("press", c.shadow)]}>
        <Text variant="micro" style={{ color: composing ? (mode === "depart" ? palette.ink900 : palette.white) : m.ink, fontSize: 12 }}>
          {label}
        </Text>
      </View>
      <PressableScale
        onPress={onPress}
        testID="shutter"
        disabled={disabled}
        scaleTo={0.9}
        haptic={false}
        accessibilityLabel={composing ? label : tr("camera.takePhoto", { label: m.label })}
        style={[styles.shutter, { borderColor: m.ring }, shadow("float", c.shadow)]}
      >
        {composing ? (
          <Animated.View key="send" entering={ZoomIn.duration(dur.fast)} exiting={FadeOut.duration(dur.instant)} style={[styles.inner, { backgroundColor: m.ring }]}>
            <Send size={30} color={mode === "depart" ? palette.ink900 : palette.white} strokeWidth={2.4} />
          </Animated.View>
        ) : (
          <Animated.View key="idle" entering={FadeIn.duration(dur.fast)} style={styles.innerWrap}>
            <LinearGradient colors={[palette.white, palette.sea50]} style={styles.inner}>
              <Mascot size={50} />
            </LinearGradient>
          </Animated.View>
        )}
      </PressableScale>
    </View>
  );
});

/** 快門兩旁的圓鈕（相簿、翻轉鏡頭）：44pt */
export const RoundButton = memo(function RoundButton({
  label,
  onPress,
  children,
  disabled,
  testID,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
  disabled?: boolean;
  testID?: string;
}) {
  useLocale();
  const { c } = useTheme();
  return (
    <PressableScale onPress={onPress} disabled={disabled} haptic="light" hitSlop={8} accessibilityLabel={label} testID={testID} style={[styles.round, { backgroundColor: c.surface }, shadow("press", c.shadow)]}>
      {children}
    </PressableScale>
  );
});

/** 方框角落的浮鈕：44pt 半透明黑底 */
export const FrameButton = memo(function FrameButton({ label, onPress, children, testID }: { label: string; onPress: () => void; children: ReactNode; testID?: string }) {
  useLocale();
  return (
    <PressableScale onPress={onPress} haptic="light" hitSlop={6} accessibilityLabel={label} style={styles.frameBtn} testID={testID}>
      {children}
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  col: { alignItems: "center" },
  tag: { height: 22, paddingHorizontal: 10, borderRadius: radii.pill, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  shutter: { width: 84, height: 84, borderRadius: 42, borderWidth: 6, padding: 4, backgroundColor: palette.mist },
  innerWrap: { flex: 1 },
  inner: { flex: 1, borderRadius: 40, alignItems: "center", justifyContent: "center" },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  frameBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(12,24,36,0.42)",
  },
});
