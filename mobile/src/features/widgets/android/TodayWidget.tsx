"use no memo";
/**
 * Android「今天」小工具（2×1，可拉成 4×1）：🔥 連續天數＋今天的狀態。
 *
 * - 計時中：任務名稱＋「計時中 · 下午 2:05 出發」（Android 小工具不能每秒更新，出發時間不會過時）；
 *   暫停中：「暫停中 · 已累積 32 分鐘」。
 * - 今天還沒拍：「還沒拍今天的」＋右邊天空藍快門（點了直接開相機）。
 * - 今天拍過了：「今天拍過了」＋淡綠勾勾。
 * 整個小工具點一下都是開相機（計時中的話相機頁就是計時畫面）。
 */
import { FlexWidget, TextWidget } from "react-native-android-widget";
import { links, todayView, type WidgetData } from "../data";
import { widgetDark, widgetLight, type WidgetColors } from "./theme";
import { tr } from "@/i18n";

export interface TodayWidgetProps {
  data: WidgetData | null;
  width: number;
  height: number;
  now?: number;
}

function Flame({ c, streak, compact }: { c: WidgetColors; streak: number; compact: boolean }) {
  const lit = streak > 0;
  return (
    <FlexWidget
      style={{
        height: "match_parent",
        width: compact ? 44 : 54,
        borderRadius: 16,
        backgroundColor: lit ? c.accentSoft : c.primarySoft,
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <TextWidget text={lit ? "🔥" : "🌱"} style={{ fontSize: compact ? 16 : 18 }} allowFontScaling={false} />
      <TextWidget text={String(streak)} style={{ fontSize: compact ? 13 : 15, fontWeight: "800", color: lit ? c.onAccent : c.textMuted }} allowFontScaling={false} />
    </FlexWidget>
  );
}

function Shutter({ c, size }: { c: WidgetColors; size: number }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: links.camera }}
      accessibilityLabel={tr("widgets.openTheCameraToSnap")}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.accent, justifyContent: "center", alignItems: "center" }}
    >
      <FlexWidget
        style={{
          width: size - 8,
          height: size - 8,
          borderRadius: (size - 8) / 2,
          backgroundGradient: { from: "#4cb0fb", to: "#1f95f2", orientation: "TL_BR" },
          borderWidth: 2,
          borderColor: "#ffffff",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <TextWidget text="📷" style={{ fontSize: Math.round(size * 0.32) }} allowFontScaling={false} />
      </FlexWidget>
    </FlexWidget>
  );
}

function render(props: TodayWidgetProps, c: WidgetColors) {
  const now = props.now ?? Date.now();
  const v = todayView(props.data, now);
  const compact = props.width < 200;
  const btn = Math.max(34, Math.min(46, props.height - 16));
  const right =
    v.kind === "todo" ? (
      <Shutter c={c} size={btn} />
    ) : v.kind === "done" ? (
      <FlexWidget style={{ width: btn, height: btn, borderRadius: btn / 2, backgroundColor: c.successSoft, justifyContent: "center", alignItems: "center" }}>
        <TextWidget text="✓" style={{ fontSize: 18, fontWeight: "800", color: c.success }} allowFontScaling={false} />
      </FlexWidget>
    ) : v.kind === "timer" ? (
      <FlexWidget style={{ width: btn, height: btn, borderRadius: btn / 2, backgroundColor: c.primarySoft, justifyContent: "center", alignItems: "center" }}>
        <TextWidget text="⏱" style={{ fontSize: 18 }} allowFontScaling={false} />
      </FlexWidget>
    ) : null;

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: links.camera }}
      accessibilityLabel={tr("widgets.paipai", { title: v.title, subtitle: v.subtitle })}
      style={{
        height: "match_parent",
        width: "match_parent",
        borderRadius: 22,
        padding: 8,
        backgroundColor: c.paper,
        flexDirection: "row",
        alignItems: "center",
      }}
    >
      <Flame c={c} streak={v.streak} compact={compact} />
      <FlexWidget style={{ flex: 1, height: "match_parent", paddingHorizontal: 10, flexDirection: "column", justifyContent: "center" }}>
        <TextWidget text={v.title} style={{ fontSize: compact ? 13 : 15, fontWeight: "800", color: c.text }} maxLines={1} truncate="END" />
        {compact && v.kind !== "timer" ? null : (
          <TextWidget
            text={v.subtitle}
            style={{ fontSize: 11, fontWeight: "500", color: v.kind === "timer" ? c.primary : c.textMuted, marginTop: 1 }}
            maxLines={1}
            truncate="END"
          />
        )}
      </FlexWidget>
      {compact && v.kind === "timer" ? null : right}
    </FlexWidget>
  );
}

export function todayWidget(props: TodayWidgetProps) {
  return { light: render(props, widgetLight), dark: render(props, widgetDark) };
}
