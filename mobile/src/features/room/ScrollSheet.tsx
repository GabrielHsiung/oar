import { type ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useTheme } from "@/theme";
import { SheetBase } from "@/ui/SheetBase";
import { Text } from "@/ui/Text";

/**
 * 會捲動的底部面板（長表單：加任務、編輯房間、公開房間預覽）：高度跟內容、最高到螢幕 90%，內容放在 ScrollView；
 * footer 是貼在底部的主按鈕（鍵盤出現時跟著上來）。和 ui/Sheet 一樣：下拖把手／背景／返回鍵關閉。
 */
export function ScrollSheet({
  open,
  onClose,
  title,
  children,
  footer,
  testID,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** 貼底的按鈕列 */
  footer?: ReactNode;
  testID?: string;
}) {
  const { c } = useTheme();
  return (
    <SheetBase
      open={open}
      onClose={onClose}
      dragArea="handle"
      testID={testID}
      header={
        title ? (
          <Text variant="headline" style={styles.title}>
            {title}
          </Text>
        ) : undefined
      }
      footer={footer ? <View style={[styles.footer, { backgroundColor: c.surface, borderTopColor: c.line }]}>{footer}</View> : undefined}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
    </SheetBase>
  );
}

const styles = StyleSheet.create({
  title: { paddingHorizontal: 22, marginBottom: 4 },
  content: { paddingHorizontal: 22, paddingTop: 4, paddingBottom: 16 },
  footer: { paddingHorizontal: 22, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
});
