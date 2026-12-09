import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { BackHandler, StyleSheet, View, useWindowDimensions } from "react-native";
import {
  BottomSheetBackdrop,
  BottomSheetFooter,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
  type BottomSheetFooterProps,
} from "@gorhom/bottom-sheet";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { radii, useTheme } from "@/theme";
import { spring } from "@/theme/motion";
import { Text } from "@/ui/Text";

/**
 * 會捲動的底部面板（長表單：加任務、編輯房間）：高度跟內容、最高到螢幕 90%，內容放在 BottomSheetScrollView；
 * footer 是貼在底部的主按鈕（鍵盤出現時跟著上來）。和 ui/Sheet 一樣：下拖／背景／返回鍵關閉。
 */
export function ScrollSheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** 貼底的按鈕列 */
  footer?: ReactNode;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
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
  const footerBottom = Math.max(insets.bottom, 12);
  const renderFooter = useCallback(
    (p: BottomSheetFooterProps) =>
      footer ? (
        <BottomSheetFooter {...p} bottomInset={0}>
          <View style={[styles.footer, { backgroundColor: c.surface, paddingBottom: footerBottom, borderTopColor: c.line }]}>{footer}</View>
        </BottomSheetFooter>
      ) : null,
    [footer, c.surface, c.line, footerBottom],
  );

  return (
    <BottomSheetModal
      ref={ref}
      onDismiss={onClose}
      enableDynamicSizing
      maxDynamicContentSize={height * 0.9}
      enablePanDownToClose
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      backdropComponent={backdrop}
      footerComponent={footer ? renderFooter : undefined}
      animationConfigs={reduce ? undefined : spring.gentle}
      backgroundStyle={{ backgroundColor: c.surface, borderRadius: radii.xl }}
      handleIndicatorStyle={{ backgroundColor: c.line, width: 40, height: 5 }}
    >
      <BottomSheetScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 4, paddingBottom: (footer ? 96 : 16) + footerBottom }}
      >
        {!!title && (
          <Text variant="headline" style={{ marginBottom: 4 }}>
            {title}
          </Text>
        )}
        {children}
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: "rgba(10,30,60,0.35)" },
  footer: { paddingHorizontal: 22, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
});
