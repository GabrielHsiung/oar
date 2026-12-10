import { memo, type ReactNode } from "react";
import { View } from "react-native";
import { Button } from "@/ui/Button";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { tr, useLocale } from "@/i18n";

/**
 * 確認面板（取代 Alert.alert）：標題＋說明＋主要動作（可以是 danger）＋「先不要」。
 * 預設焦點在安全的那一邊：取消按鈕在下面、大小一樣，不會誤觸。
 */
export const ConfirmSheet = memo(function ConfirmSheet({
  open,
  title,
  body,
  confirm,
  danger,
  cancel = tr("common.neverMind"),
  onConfirm,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  body?: string;
  confirm: string;
  danger?: boolean;
  cancel?: string;
  onConfirm: () => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  useLocale();
  return (
    <Sheet open={open} onClose={onClose}>
      <Text variant="headline" style={{ marginBottom: 6 }}>
        {title}
      </Text>
      {!!body && (
        <Text variant="callout" color="textMuted" style={{ marginBottom: 14 }}>
          {body}
        </Text>
      )}
      {children}
      <View style={{ gap: 10, marginTop: 8 }}>
        <Button title={confirm} variant={danger ? "danger" : "primary"} onPress={onConfirm} />
        <Button title={cancel} variant="secondary" onPress={onClose} />
      </View>
    </Sheet>
  );
});
