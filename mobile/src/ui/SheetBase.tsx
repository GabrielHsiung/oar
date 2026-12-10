/**
 * 底部面板的共用底層（取代 @gorhom/bottom-sheet）。
 *
 * 為什麼自己寫：2026-12-10 實機（Android APK）測試，gorhom v5 的 BottomSheetModal 在
 * RN 0.88＋Reanimated 4.7＋Gesture Handler 3 的組合下「按了只有震動、面板沒出來」（旅程「＋」、我 › 照片都一樣）。
 * 這裡只用 RN 內建的 Modal（Android 是獨立的 Dialog 視窗，蓋在所有畫面上，包含原生 modal 頁）
 * ＋Reanimated（UI 執行緒動畫）＋Gesture Handler Pan（下拖關閉），沒有 portal、沒有量測時序的問題。
 *
 * - 高度：跟內容（maxHeight 以內），或固定 height（留言）。
 * - 關閉：下拖（超過 30% 或速度夠快）、點背景、Android 返回鍵（Modal onRequestClose）。
 * - 鍵盤：面板整個往上推鍵盤的高度（若系統已經幫忙縮了視窗，只補差額）。
 * - dragArea："panel" 整片都能拖（內容不捲動時）；"handle" 只有上面把手／標題列能拖（內容會捲動時）。
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Keyboard, Modal, Platform, Pressable, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { radii, useTheme } from "@/theme";
import { spring } from "@/theme/motion";
import { useT } from "@/i18n";

export interface SheetBaseProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  /** 固定高度（px）；沒給＝跟內容 */
  height?: number;
  /** 最高（預設螢幕 90%） */
  maxHeight?: number;
  dragArea?: "panel" | "handle";
  /** dragArea="handle" 時，跟把手一起能拖的頂部內容（標題列） */
  header?: ReactNode;
  /** 貼在面板最下面（不跟內容捲動）的列 */
  footer?: ReactNode;
  /** 內容有橫向捲動：左右滑時不要觸發下拖 */
  horizontalContent?: boolean;
  /** 關閉動畫結束（Modal 真的拿掉）之後 */
  onHidden?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

const CLOSE_MS = 200;

export function SheetBase({
  open,
  onClose,
  children,
  height,
  maxHeight,
  dragArea = "panel",
  header,
  footer,
  horizontalContent,
  onHidden,
  contentStyle,
  testID,
}: SheetBaseProps) {
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const reduce = useReducedMotion();
  const [visible, setVisible] = useState(open);
  const panelH = useSharedValue(win.height);
  const ty = useSharedValue(win.height);
  /** 這次打開已經滑上來了；measured＝面板量過高度（還掛著時再打開，直接滑上來） */
  const shown = useRef(false);
  const measured = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onHiddenRef = useRef(onHidden);
  onHiddenRef.current = onHidden;

  const requestClose = useCallback(() => onCloseRef.current(), []);
  const hide = useCallback(() => {
    measured.current = false;
    setVisible(false);
    onHiddenRef.current?.();
  }, []);

  // 打開：先掛上 Modal，量到面板高度後滑上來（onPanelLayout）；關閉：滑下去再拿掉 Modal
  useEffect(() => {
    if (open) {
      if (visible && measured.current) {
        // 關閉動畫途中又打開：從現在的位置滑回來
        shown.current = true;
        ty.value = reduce ? withTiming(0, { duration: 160 }) : withSpring(0, spring.gentle);
        return;
      }
      shown.current = false;
      ty.value = win.height;
      setVisible(true);
    } else if (visible) {
      ty.value = withTiming(Math.max(panelH.value, 200), { duration: reduce ? 120 : CLOSE_MS, easing: Easing.bezier(0.32, 0.72, 0, 1) }, (done) => {
        if (done) scheduleOnRN(hide);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const onPanelLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const h = e.nativeEvent.layout.height;
      panelH.value = h;
      measured.current = true;
      if (!shown.current && open) {
        shown.current = true;
        ty.value = h;
        ty.value = reduce ? withTiming(0, { duration: 160 }) : withSpring(0, spring.gentle);
      }
    },
    [open, reduce, panelH, ty],
  );

  /* ───────── 鍵盤：系統沒縮視窗時自己往上推 ───────── */
  const [kb, setKb] = useState(0);
  const [rootH, setRootH] = useState(0);
  const fullH = useRef(0);
  useEffect(() => {
    if (!visible) return;
    const showEvt = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const a = Keyboard.addListener(showEvt, (e) => setKb(e.endCoordinates.height));
    const b = Keyboard.addListener(hideEvt, () => setKb(0));
    return () => {
      a.remove();
      b.remove();
    };
  }, [visible]);
  const onRootLayout = useCallback((e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (h > fullH.current) fullH.current = h;
    setRootH(h);
  }, []);
  const shrunk = fullH.current && rootH ? fullH.current - rootH : 0;
  const lift = Math.max(0, kb - shrunk);

  /* ───────── 下拖關閉 ───────── */
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY(8)
        .failOffsetX(horizontalContent ? [-10, 10] : [-24, 24])
        .onUpdate((e) => {
          "worklet";
          ty.value = e.translationY > 0 ? e.translationY : e.translationY * 0.12;
        })
        .onEnd((e) => {
          "worklet";
          if (e.translationY > panelH.value * 0.3 || e.velocityY > 900) {
            scheduleOnRN(requestClose);
          } else {
            ty.value = withSpring(0, { ...spring.dismiss, velocity: e.velocityY });
          }
        }),
    [horizontalContent, panelH, ty, requestClose],
  );

  const panelStyle = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(-40, ty.value) }] }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(ty.value, [0, Math.max(1, panelH.value)], [1, 0], "clamp"),
  }));

  if (!visible) return null;

  const max = maxHeight ?? win.height * 0.9;
  const bottomPad = Math.max(insets.bottom, 12) + 4;
  const handle = (
    <View style={styles.handleWrap}>
      <View style={[styles.handle, { backgroundColor: c.line }]} />
    </View>
  );

  const panel = (
    <Animated.View
      testID={testID}
      onLayout={onPanelLayout}
      style={[
        styles.panel,
        { backgroundColor: c.surface, maxHeight: max - lift, marginBottom: lift },
        height ? { height: Math.min(height, max - lift) } : null,
        panelStyle,
      ]}
    >
      {dragArea === "handle" ? (
        <GestureDetector gesture={pan}>
          <View collapsable={false}>
            {handle}
            {header}
          </View>
        </GestureDetector>
      ) : (
        handle
      )}
      <View style={[height ? styles.fill : styles.shrink, contentStyle]}>{children}</View>
      {footer ? <View style={{ paddingBottom: lift ? 8 : bottomPad }}>{footer}</View> : <View style={{ height: lift ? 8 : bottomPad }} />}
    </Animated.View>
  );

  return (
    <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={requestClose} hardwareAccelerated>
      <GestureHandlerRootView style={styles.root} onLayout={onRootLayout}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={requestClose} accessibilityRole="button" accessibilityLabel={tr("common.close")} testID={testID ? `${testID}-backdrop` : undefined} />
        </Animated.View>
        <View style={styles.bottom} pointerEvents="box-none">
          {dragArea === "panel" ? <GestureDetector gesture={pan}>{panel}</GestureDetector> : panel}
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backdrop: { backgroundColor: "rgba(10,30,60,0.38)" },
  bottom: { flex: 1, justifyContent: "flex-end" },
  panel: { borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl, overflow: "hidden" },
  handleWrap: { alignItems: "center", paddingTop: 8, paddingBottom: 6 },
  handle: { width: 40, height: 5, borderRadius: 3 },
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
});
