import { memo, useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { AppState, Linking, Platform, StyleSheet, View } from "react-native";
import { CameraView, useCameraPermissions, type CameraType, type FlashMode } from "expo-camera";
import { GestureDetector, useExclusiveGestures, usePinchGesture, useSimultaneousGestures, useTapGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { palette } from "@/theme";
import { dur } from "@/theme/motion";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { feel } from "./feel";
import { useT } from "@/i18n";

export type CameraStatus = "checking" | "undetermined" | "denied" | "unavailable" | "starting" | "live";

export interface CameraBoxHandle {
  /** 拍一張（相機沒準備好時 null） */
  take(): Promise<{ uri: string; width: number; height: number } | null>;
}

/**
 * 方框裡的相機（docs/RN-UX.md §5.1）：
 * - 只在 active（分頁聚焦＋App 在前景＋沒有東西疊在上面）時開著，省電、Android 不搶相機。
 * - 權限：未決定 → 海豹 wave＋「打開相機」；被拒 → 海豹 sleepy＋「去設定打開」（畫面另外自動切文字模式）；
 *   找不到相機（模擬器）→ 同被拒。
 * - 手勢（UI 執行緒）：捏合縮放（zoom 0–0.5）、雙擊翻轉鏡頭、點一下對焦（顯示對焦框）。左右滑不做事（避免和轉盤打架）。
 *   expo-camera 沒有「指定點對焦」API：點一下會觸發一次自動對焦（autofocus on → 鎖定），2.5 秒後回到連續對焦。
 */
const RealCameraBox = memo(function CameraBox({
  ref,
  active,
  facing,
  flash,
  gesturesEnabled,
  onStatus,
  onFlip,
  onTextMode,
}: {
  ref?: Ref<CameraBoxHandle>;
  active: boolean;
  facing: CameraType;
  flash: FlashMode;
  /** 預覽／文字模式時關掉手勢 */
  gesturesEnabled: boolean;
  onStatus: (s: CameraStatus) => void;
  onFlip: () => void;
  onTextMode: () => void;
}) {
  const { tr } = useT();
  const [perm, request, recheck] = useCameraPermissions();
  const cam = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(0);
  const [focusMode, setFocusMode] = useState<"on" | "off">("off");
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduce = useReducedMotion();

  // 網頁版的 expo-camera 永遠回 canAskAgain: true：被拒（status denied）就當作「不能再問」，畫面才會切文字模式、顯示重新試試
  const blocked = !!perm && !perm.granted && (!perm.canAskAgain || (Platform.OS === "web" && perm.status === "denied"));
  const status: CameraStatus = !perm
    ? "checking"
    : failed
      ? "unavailable"
      : !perm.granted
        ? !blocked
          ? "undetermined"
          : "denied"
        : ready
          ? "live"
          : "starting";

  useEffect(() => onStatus(status), [status, onStatus]);
  // 從系統設定打開權限後回到 App：重新讀一次（hook 只在掛上時讀）
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void recheck();
    });
    return () => sub.remove();
  }, [recheck]);
  // 網頁版：離開畫面時串流關掉了，回來要重新等 ready
  useEffect(() => {
    if (Platform.OS === "web" && !active) setReady(false);
  }, [active]);
  // 換鏡頭：縮放歸零、重新等 ready
  useEffect(() => {
    setZoom(0);
  }, [facing]);
  // 注意：active 切回來時 onCameraReady 不一定會再觸發，所以 ready 一旦為真就保留
  useEffect(
    () => () => {
      if (focusTimer.current) clearTimeout(focusTimer.current);
    },
    [],
  );

  useImperativeHandle(
    ref,
    () => ({
      async take() {
        if (!cam.current || !ready || !active) return null;
        try {
          // 網頁：expo-camera 預覽有左右翻，但拍下來的沒翻 → 前鏡頭自己翻（和預覽一樣）；存 JPEG（預設是很大的 PNG）
          const web = Platform.OS === "web" ? { isImageMirror: facing === "front", imageType: "jpg" } : {};
          const p = await cam.current.takePictureAsync({ quality: 0.7, shutterSound: false, ...(web as object) });
          return p ? { uri: p.uri, width: p.width, height: p.height } : null;
        } catch {
          return null;
        }
      },
    }),
    [ready, active, facing],
  );

  /* ───── 對焦框 ───── */
  const fx = useSharedValue(0);
  const fy = useSharedValue(0);
  const fo = useSharedValue(0);
  const fs = useSharedValue(1);
  const ringStyle = useAnimatedStyle(() => ({
    opacity: fo.value,
    transform: [{ translateX: fx.value - 36 }, { translateY: fy.value - 36 }, { scale: fs.value }],
  }));

  const refocus = useCallback(() => {
    // 從連續對焦切成「對焦一次」會觸發一次對焦；已經是 on 就先切回 off 再切 on
    setFocusMode("off");
    requestAnimationFrame(() => setFocusMode("on"));
    if (focusTimer.current) clearTimeout(focusTimer.current);
    focusTimer.current = setTimeout(() => setFocusMode("off"), 2500);
  }, []);

  /* ───── 手勢 ───── */
  const zoomStart = useSharedValue(0);
  const zoomNow = useSharedValue(0);
  useEffect(() => {
    zoomNow.value = zoom;
  }, [zoom, zoomNow]);

  const live = status === "live" && gesturesEnabled;

  const pinch = usePinchGesture({
    enabled: live,
    onBegin: () => {
      "worklet";
      zoomStart.value = zoomNow.value;
    },
    onUpdate: (e) => {
      "worklet";
      const z = Math.min(0.5, Math.max(0, zoomStart.value + (e.scale - 1) * 0.22));
      if (Math.abs(z - zoomNow.value) > 0.004) {
        zoomNow.value = z;
        scheduleOnRN(setZoom, z);
      }
    },
  });

  const doubleTap = useTapGesture({
    enabled: live,
    numberOfTaps: 2,
    maxDelay: 260,
    onActivate: () => {
      "worklet";
      scheduleOnRN(onFlip);
    },
  });

  const singleTap = useTapGesture({
    enabled: live,
    maxDuration: 250,
    onActivate: (e) => {
      "worklet";
      fx.value = e.x;
      fy.value = e.y;
      fs.value = reduce ? 1 : 1.35;
      fs.value = withTiming(1, { duration: dur.base });
      fo.value = withSequence(withTiming(1, { duration: dur.instant }), withDelay(700, withTiming(0, { duration: dur.base })));
      scheduleOnRN(refocus);
    },
  });

  const taps = useExclusiveGestures(doubleTap, singleTap);
  const gesture = useSimultaneousGestures(pinch, taps);

  if (!perm) return <View style={[StyleSheet.absoluteFill, styles.dark]} />;

  if (!perm.granted || failed) {
    const denied = failed || blocked;
    // 網頁版沒有「系統設定」可以跳：被拒時改成「到網站設定允許，再重新試試」（重新 getUserMedia）
    const web = Platform.OS === "web";
    return (
      <View style={[StyleSheet.absoluteFill, styles.permission]}>
        <Mascot mood={denied ? "sleepy" : "wave"} size={92} />
        <Text variant="bodyStrong" align="center" style={styles.permTitle}>
          {failed ? tr("camera.thisDeviceHasNoCamera") : denied ? tr("camera.camerasNotOnYet") : tr("camera.paipaiWantsToSeeWhat")}
        </Text>
        {!failed && (
          <Text variant="caption" align="center" style={styles.permHint}>
            {denied ? (web ? tr("web.cameraBlockedHint") : tr("camera.cameraDeniedHint")) : tr("camera.cameraAskHint")}
          </Text>
        )}
        {!failed && (
          <Button
            title={denied ? (web ? tr("web.tryAgain") : tr("camera.turnOnInSettings")) : tr("camera.turnOnCamera")}
            variant="sun"
            size="md"
            onPress={() => {
              if (denied && !web) void Linking.openSettings();
              else
                void request().then((r) => {
                  if (!r.granted) feel.warning();
                });
            }}
            style={styles.permButton}
          />
        )}
        <PressableScale onPress={onTextMode} haptic="light" hitSlop={10} accessibilityLabel={tr("camera.logItWithTextInstead")} style={styles.permLink}>
          <Text variant="caption" style={{ color: "rgba(255,255,255,0.78)" }}>
            {denied ? tr("camera.logItWithTextInstead") : tr("camera.orJustTypeItFor")}
          </Text>
        </PressableScale>
      </View>
    );
  }

  return (
    <GestureDetector gesture={gesture}>
      <View style={StyleSheet.absoluteFill} collapsable={false}>
        {/* 網頁版的 CameraView 不支援 active：不在畫面上（換分頁、Safari 到背景）就整個拿掉，關掉鏡頭串流 */}
        {Platform.OS === "web" && !active ? (
          <View style={[StyleSheet.absoluteFill, styles.dark]} />
        ) : (
        <CameraView
          ref={cam}
          style={StyleSheet.absoluteFill}
          facing={facing}
          flash={flash}
          zoom={zoom}
          autofocus={focusMode}
          active={active}
          mirror={facing === "front"}
          animateShutter={false}
          onCameraReady={() => setReady(true)}
          onMountError={() => setFailed(true)}
        />
        )}
        <Animated.View pointerEvents="none" style={[styles.ring, ringStyle]} />
      </View>
    </GestureDetector>
  );
});

/** 示範建置（EXPO_PUBLIC_DEMO=1）在模擬器上沒有相機：換成範例照片相機（DemoCameraBox.tsx；一般建置不打包） */
export const CameraBox: typeof RealCameraBox =
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  process.env.EXPO_PUBLIC_DEMO === "1" ? (require("./DemoCameraBox") as typeof import("./DemoCameraBox")).pickCameraBox(RealCameraBox) : RealCameraBox;

const styles = StyleSheet.create({
  dark: { backgroundColor: "#0c1824" },
  permission: { alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: "#0c1824" },
  permTitle: { color: palette.white, marginTop: 10 },
  permHint: { color: "rgba(255,255,255,0.7)", marginTop: 6, maxWidth: 260 },
  permButton: { marginTop: 16, alignSelf: "center" },
  permLink: { marginTop: 12, paddingVertical: 6, paddingHorizontal: 10 },
  ring: {
    position: "absolute",
    left: 0,
    top: 0,
    width: 72,
    height: 72,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: palette.sun400,
  },
});
