import { useState, type ReactNode } from "react";
import { ScrollView, TextInput } from "react-native";
import { SheetBase } from "./SheetBase";

/**
 * 底部面板（docs/RN-UX.md §4）：高度跟內容、往下拖／點背景／Android 返回鍵關閉、鍵盤出現時整個往上推。
 * 底層是 SheetBase（RN Modal＋Reanimated＋Gesture Handler；不再用 @gorhom/bottom-sheet，原因見 SheetBase 檔頭）。
 *
 *   <Sheet open={open} onClose={() => setOpen(false)}>…</Sheet>
 *
 * 內容會捲動（長清單）時給 scrollable：只有把手能拖，內容放進 ScrollView。
 */
export function Sheet({
  open,
  onClose,
  children,
  horizontalContent,
  scrollable,
  testID,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  /** 內容有橫向捲動（轉盤）：左右滑時不要被面板的下拖手勢搶走 */
  horizontalContent?: boolean;
  /** 內容可能比螢幕高：包一層 ScrollView，只有把手能拖 */
  scrollable?: boolean;
  testID?: string;
}) {
  // 內容比面板高（小螢幕、長清單）時自動變成可捲動，只剩把手能拖（不然下面的按鈕會被切掉）
  const [boxH, setBoxH] = useState(0);
  const [contentH, setContentH] = useState(0);
  const scroll = scrollable || (boxH > 0 && contentH > boxH + 1);
  return (
    <SheetBase open={open} onClose={onClose} horizontalContent={horizontalContent} dragArea={scroll ? "handle" : "panel"} testID={testID}>
      <ScrollView
        scrollEnabled={scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 4 }}
        showsVerticalScrollIndicator={false}
        onLayout={(e) => setBoxH(e.nativeEvent.layout.height)}
        onContentSizeChange={(_w, h) => setContentH(h)}
      >
        {children}
      </ScrollView>
    </SheetBase>
  );
}

/** 面板裡的輸入框（以前是 BottomSheetTextInput；現在面板自己處理鍵盤，用一般 TextInput 就好） */
export const SheetTextInput = TextInput;
