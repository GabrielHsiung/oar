import { memo, useImperativeHandle, useRef, type ComponentRef, type Ref } from "react";
import { Linking, Platform, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { captureRef } from "react-native-view-shot";
import { palette, radii } from "@/theme";
import { dur } from "@/theme/motion";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useShake } from "@/ui/useShake";
import { useT } from "@/i18n";

export const CAPTION_MAX = 40;
const SHOT_SIZE = 1080;

export interface TextCardHandle {
  /** 擷取成 1080 正方形 JPEG（file://） */
  capture(): Promise<string | null>;
  shake(): void;
  focus(): void;
  blur(): void;
}

/**
 * 文字模式（docs/RN-UX.md §5.4）：方框變漸層卡（sun-100 → white → sea-100），海豹 wow 56pt，
 * 中間大字輸入（22/bold，最多 40 字，右上 12/40）。
 * 送出時用 react-native-view-shot 擷取成 1080 正方形圖（字＋小海豹），照片串、限時動態統一顯示。
 *
 * 擷取的是「下面那一張」靜態卡（純 Text，沒有游標／placeholder／字數），上面那張才是可以打字的。
 */
export const TextCard = memo(function TextCard({
  ref,
  value,
  onChange,
  placeholder,
  cameraDenied,
  onSubmit,
}: {
  ref?: Ref<TextCardHandle>;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  /** 相機被拒時頂部提示「去設定打開」 */
  cameraDenied: boolean;
  onSubmit: () => void;
}) {
  const { tr } = useT();
  const shotRef = useRef<ComponentRef<typeof View>>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const { style: shakeStyle, shake } = useShake();

  useImperativeHandle(
    ref,
    () => ({
      async capture() {
        if (!shotRef.current) return null;
        try {
          return await captureRef(shotRef as unknown as Parameters<typeof captureRef>[0], { format: "jpg", quality: 0.9, width: SHOT_SIZE, height: SHOT_SIZE, result: "tmpfile" });
        } catch {
          return null;
        }
      },
      shake,
      focus: () => input.current?.focus(),
      blur: () => input.current?.blur(),
    }),
    [shake],
  );

  return (
    <Animated.View entering={FadeIn.duration(dur.fast)} exiting={FadeOut.duration(dur.fast)} style={StyleSheet.absoluteFill}>
      {/* 擷取用（被上面那張蓋住，但 view-shot 會把它單獨畫出來） */}
      <View ref={shotRef} collapsable={false} style={StyleSheet.absoluteFill}>
        <CardArt>
          <Text style={styles.shotText} align="center">
            {value.trim()}
          </Text>
        </CardArt>
      </View>

      {/* 可以打字的那張 */}
      <View style={StyleSheet.absoluteFill}>
        <CardArt>
          <Animated.View style={[styles.inputWrap, shakeStyle]}>
            <TextInput
              ref={input}
              value={value}
              onChangeText={(t) => onChange(Array.from(t).slice(0, CAPTION_MAX).join(""))}
              placeholder={placeholder}
              placeholderTextColor={palette.ink300}
              multiline
              maxLength={CAPTION_MAX * 2}
              submitBehavior="submit"
              returnKeyType="send"
              onSubmitEditing={onSubmit}
              autoFocus={!cameraDenied}
              textAlign="center"
              accessibilityLabel={tr("camera.writeSomething")}
              style={styles.input}
              maxFontSizeMultiplier={1.3}
            />
          </Animated.View>
        </CardArt>
        <Text variant="caption" tabular style={styles.count}>
          {Array.from(value).length}/{CAPTION_MAX}
        </Text>
        {/* 網頁版沒有系統設定頁可以跳（相機那一格有「重新試試」） */}
        {cameraDenied && Platform.OS !== "web" && (
          <PressableScale onPress={() => void Linking.openSettings()} haptic="light" accessibilityLabel={tr("camera.camerasNotOnYetTurn")} style={styles.denied}>
            <Text variant="caption" style={{ color: palette.ink700, fontWeight: "700" }}>
              {tr("camera.camerasOffTurnOnIn")}
            </Text>
          </PressableScale>
        )}
      </View>
    </Animated.View>
  );
});

function CardArt({ children }: { children: React.ReactNode }) {
  return (
    <LinearGradient colors={[palette.sun100, palette.white, palette.sea100]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
      <Mascot mood="wow" size={56} />
      <View style={styles.body}>{children}</View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
  body: { alignSelf: "stretch", marginTop: 12, minHeight: 90, justifyContent: "flex-start" },
  shotText: { fontSize: 22, lineHeight: 31, fontWeight: "800", color: palette.ink900 },
  inputWrap: { alignSelf: "stretch" },
  input: { fontSize: 22, lineHeight: 31, fontWeight: "800", color: palette.ink900, textAlign: "center", padding: 0, minHeight: 62, textAlignVertical: "top" },
  count: { position: "absolute", top: 16, right: 20, color: palette.ink500 },
  denied: { position: "absolute", top: 12, left: 60, height: 30, paddingHorizontal: 12, borderRadius: radii.pill, backgroundColor: "rgba(255,255,255,0.8)", justifyContent: "center" },
});
