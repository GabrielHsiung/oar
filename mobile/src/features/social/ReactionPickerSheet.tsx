import { memo, useState } from "react";
import { StyleSheet, Text as RNText, View } from "react-native";
import { SheetTextInput as BottomSheetTextInput } from "@/ui/Sheet";
import { firstGrapheme } from "@paipai/core/store/actions";
import { palette, radii, useTheme } from "@/theme";
import { PressableScale } from "@/ui/PressableScale";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { MORE_EMOJIS, QUICK_EMOJIS } from "./emoji";

const ALL_EMOJIS = [...QUICK_EMOJIS, ...MORE_EMOJIS.filter((e) => !(QUICK_EMOJIS as readonly string[]).includes(e))].slice(0, 24);
import { useT } from "@/i18n";

/**
 * 「＋」更多表情（RN-UX §5.5）：6×4 表情格＋用鍵盤打任何一個表情。
 * 組合表情（膚色、ZWJ）用 core 的 firstGrapheme 只留第一個字（QA #17）。
 */
export const ReactionPickerSheet = memo(function ReactionPickerSheet({
  open,
  onClose,
  mine,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  /** 我目前的表情（高亮） */
  mine: string | null;
  onPick: (emoji: string) => void;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const [typed, setTyped] = useState("");
  const pick = (e: string) => {
    onPick(e);
    setTyped("");
    onClose();
  };
  const custom = firstGrapheme(typed);
  // 粗略判斷是不是表情（不用 \p{…}：Hermes 舊版不一定支援 Unicode property escapes）
  // i18n-exempt: CJK range check
  const isEmoji = !!custom && /[©®‼-㊙]|[\uD83C-\uDBFF][\uDC00-\uDFFF]/.test(custom) && !/[㐀-鿿]/.test(custom);

  return (
    <Sheet open={open} onClose={onClose} testID="reaction-picker">
      <Text variant="headline" style={{ marginBottom: 14, marginTop: 4 }}>
        {tr("social.pickAnEmoji")}
      </Text>
      <View style={styles.grid}>
        {ALL_EMOJIS.map((e, i) => (
          <PressableScale
            key={e}
            haptic="light"
            scaleTo={0.8}
            onPress={() => pick(e)}
            testID={`reaction-emoji-${i}`}
            accessibilityLabel={tr("social.reactWith2", { e })}
            style={[styles.cell, mine === e && { backgroundColor: palette.coral100 }]}
          >
            <RNText style={styles.emoji} allowFontScaling={false}>
              {e}
            </RNText>
          </PressableScale>
        ))}
      </View>
      <View style={[styles.inputRow, { backgroundColor: c.surfaceMuted }]}>
        <BottomSheetTextInput
          value={typed}
          onChangeText={setTyped}
          placeholder={tr("social.orTypeAnEmojiOn")}
          placeholderTextColor={c.textFaint}
          selectionColor={c.primary}
          returnKeyType="done"
          onSubmitEditing={() => isEmoji && pick(custom)}
          style={[styles.input, { color: c.text }]}
          maxLength={24}
        />
        {isEmoji && (
          <PressableScale haptic="light" onPress={() => pick(custom)} style={[styles.send, { backgroundColor: c.surface }]} accessibilityLabel={tr("social.reactWith3", { custom })}>
            <RNText style={styles.emoji} allowFontScaling={false}>
              {custom}
            </RNText>
          </PressableScale>
        )}
      </View>
    </Sheet>
  );
});

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 6 },
  cell: { width: "16%", aspectRatio: 1, borderRadius: radii.md, alignItems: "center", justifyContent: "center" },
  emoji: { fontSize: 28, lineHeight: 36 },
  inputRow: { marginTop: 16, height: 52, borderRadius: radii.lg, flexDirection: "row", alignItems: "center", paddingLeft: 16, paddingRight: 6 },
  input: { flex: 1, fontSize: 16, height: "100%", paddingVertical: 0 },
  send: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
});
