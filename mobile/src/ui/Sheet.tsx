import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { BackHandler, StyleSheet } from "react-native";
import { BottomSheetBackdrop, BottomSheetModal, BottomSheetView, type BottomSheetBackdropProps } from "@gorhom/bottom-sheet";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { radii, useTheme } from "@/theme";
import { spring } from "@/theme/motion";

/**
 * 底部面板（docs/RN-UX.md §4）：@gorhom/bottom-sheet v5 的 BottomSheetModal 包一層。
 * 高度跟內容（enableDynamicSizing）、往下拖／點背景／Android 返回鍵關閉、鍵盤 interactive。
 * 動畫與拖曳都在 UI 執行緒。需要 app/_layout.tsx 的 BottomSheetModalProvider。
 *
 *   <Sheet open={open} onClose={() => setOpen(false)}>…</Sheet>
 */
export function Sheet({
  open,
  onClose,
  children,
  horizontalContent,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  /** 內容有橫向捲動（轉盤）：左右滑時不要被面板的下拖手勢搶走 */
  horizontalContent?: boolean;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const ref = useRef<BottomSheetModal>(null);

  useEffect(() => {
    if (open) ref.current?.present();
    else ref.current?.dismiss();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [open, onClose]);

  const backdrop = useCallback(
    (p: BottomSheetBackdropProps) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} opacity={1} style={[p.style, styles.backdrop]} />,
    [],
  );

  return (
    <BottomSheetModal
      ref={ref}
      onDismiss={onClose}
      enableDynamicSizing
      enablePanDownToClose
      activeOffsetY={horizontalContent ? [-12, 12] : undefined}
      failOffsetX={horizontalContent ? [-10, 10] : undefined}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      backdropComponent={backdrop}
      animationConfigs={reduce ? undefined : spring.gentle}
      backgroundStyle={{ backgroundColor: c.surface, borderRadius: radii.xl }}
      handleIndicatorStyle={{ backgroundColor: c.line, width: 40, height: 5 }}
    >
      <BottomSheetView style={{ paddingHorizontal: 22, paddingTop: 4, paddingBottom: Math.max(insets.bottom, 16) + 8 }}>{children}</BottomSheetView>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: "rgba(10,30,60,0.35)" },
});
