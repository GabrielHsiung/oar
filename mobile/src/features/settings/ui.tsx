/**
 * 設定頁的共用外觀（iOS「設定」的語彙）：
 * - SettingsPage：返回鍵＋大標題；往上捲時大標題淡出、頂列小標題淡入（Reanimated 捲動 handler，UI 執行緒）。
 *   內容用 KeyboardAwareScrollView（有輸入框的頁面鍵盤不擋字）。
 * - Group：圓角白底群組（上面小標、下面說明）；Row／ChoiceRow／SwitchRow：一列一件事，觸控目標 ≥ 52pt。
 * 子頁一律 push（右滑返回），不跳 modal。
 */
import { Children, Fragment, isValidElement, memo, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { router } from "expo-router";
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Check, ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react-native";
import { palette, radii, shadow, space, useTheme } from "@/theme";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { Switch } from "./Switch";
import { useLocale, useT } from "@/i18n";

export const HEADER_H = 52;

/** 返回（沒有上一頁時回「我」） */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/me");
}

export function SettingsPage({
  title,
  children,
  right,
  contentStyle,
  largeTitle = true,
}: {
  title: string;
  children?: ReactNode;
  /** 頂列右邊（例如「儲存」） */
  right?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  /** false：不顯示大標題（頂列一直顯示小標題） */
  largeTitle?: boolean;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });
  const small = useAnimatedStyle(() => ({
    opacity: largeTitle ? interpolate(y.value, [22, 44], [0, 1], Extrapolation.CLAMP) : 1,
  }));
  const bar = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [0, 12], [0, 1], Extrapolation.CLAMP),
  }));
  const big = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [0, 30], [1, 0], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(y.value, [-80, 0], [1.08, 1], Extrapolation.CLAMP) }],
  }));

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <StatusBar style="dark" />
      <KeyboardAwareScrollView
        // Reanimated 的捲動 handler（worklet）；KeyboardAwareScrollView 底下就是 Reanimated.ScrollView
        onScroll={onScroll as never}
        scrollEventThrottle={16}
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[{ paddingTop: insets.top + HEADER_H, paddingBottom: insets.bottom + 40, paddingHorizontal: space.page }, contentStyle]}
      >
        {largeTitle && (
          <Animated.View style={[styles.bigTitle, big]}>
            <Text variant="title" accessibilityRole="header">
              {title}
            </Text>
          </Animated.View>
        )}
        {children}
      </KeyboardAwareScrollView>

      {/* 頂列：捲動後才出現底色與細線 */}
      <View style={[styles.header, { paddingTop: insets.top, height: insets.top + HEADER_H }]} pointerEvents="box-none">
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.bg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line }, bar]} />
        <View style={styles.headerRow} pointerEvents="box-none">
          <PressableScale onPress={goBack} testID="page-back" haptic="select" hitSlop={8} accessibilityLabel={tr("common.back")} style={[styles.back, { backgroundColor: c.surface }, shadow("press", c.shadow)]}>
            <ChevronLeft size={24} color={c.text} strokeWidth={2.4} />
          </PressableScale>
          <Animated.View style={[styles.smallTitle, small]} pointerEvents="none">
            <Text variant="bodyStrong" numberOfLines={1}>
              {title}
            </Text>
          </Animated.View>
          <View style={styles.right}>{right}</View>
        </View>
      </View>
    </View>
  );
}

/* ───────── 群組 ───────── */

export function Group({
  title,
  footer,
  children,
  style,
  inset = 60,
}: {
  title?: string;
  footer?: ReactNode;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** 分隔線左邊縮排（有圖示 60、純文字 18） */
  inset?: number;
}) {
  const { c } = useTheme();
  // 每兩列中間一條細線（跳過 null／false）
  const items = Children.toArray(children).filter((x) => isValidElement(x));
  return (
    <View style={[styles.group, style]}>
      {title ? (
        <Text variant="caption" color="textMuted" style={styles.groupTitle}>
          {title}
        </Text>
      ) : null}
      <View style={[styles.groupBox, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
        {items.map((child, i) => (
          <Fragment key={(isValidElement(child) && child.key) || i}>
            {i > 0 && <Divider inset={inset} />}
            {child}
          </Fragment>
        ))}
      </View>
      {footer ? (
        typeof footer === "string" ? (
          <Text variant="caption" color="textMuted" style={styles.footer}>
            {footer}
          </Text>
        ) : (
          <View style={styles.footer}>{footer}</View>
        )
      ) : null}
    </View>
  );
}

export function Divider({ inset = 60 }: { inset?: number }) {
  const { c } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth * 2, backgroundColor: c.line, marginLeft: inset }} />;
}

/** 左邊的彩色小方塊圖示 */
export const RowIcon = memo(function RowIcon({ icon: Icon, color, children }: { icon?: LucideIcon; color: string; children?: ReactNode }) {
  useLocale();
  return (
    <View style={[styles.rowIcon, { backgroundColor: color }]}>
      {Icon ? <Icon size={18} color={palette.white} strokeWidth={2.4} /> : children}
    </View>
  );
});

export const ICON = {
  sea: palette.sea500,
  sky: palette.sea400,
  leaf: palette.leaf500,
  sun: "#f5b400",
  coral: palette.coral400,
  ink: palette.ink900,
  gray: palette.ink500,
} as const;

export const Row = memo(function Row({
  icon,
  iconColor = ICON.sea,
  leading,
  title,
  subtitle,
  value,
  trailing,
  onPress,
  chevron = true,
  tone = "default",
  disabled,
  accessibilityLabel,
  testID,
}: {
  icon?: LucideIcon;
  iconColor?: string;
  /** 自訂左邊（取代 icon） */
  leading?: ReactNode;
  title: string;
  subtitle?: string;
  /** 右邊灰字（目前的設定值） */
  value?: string;
  trailing?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  tone?: "default" | "danger" | "center-danger" | "primary";
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const center = tone === "center-danger";
  const color = tone === "danger" || center ? c.danger : tone === "primary" ? c.primary : c.text;
  const content = (
    <>
      {leading ?? (icon ? <RowIcon icon={icon} color={iconColor} /> : null)}
      <View style={[styles.rowText, center && { alignItems: "center" }]}>
        <Text variant="body" numberOfLines={1} style={[{ color }, (tone !== "default" || center) && { fontWeight: "600" }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" color="textMuted" numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="callout" color="textMuted" numberOfLines={1} style={styles.value}>
          {value}
        </Text>
      ) : null}
      {trailing}
      {onPress && chevron && !center ? <ChevronRight size={20} color={c.textFaint} /> : null}
    </>
  );
  if (!onPress) {
    return <View style={[styles.row, !icon && !leading && styles.rowPlain]} testID={testID}>{content}</View>;
  }
  return (
    <PressableScale
      onPress={onPress}
      testID={testID}
      disabled={disabled}
      scaleTo={0.985}
      haptic="select"
      accessibilityLabel={accessibilityLabel ?? [title, value, subtitle].filter(Boolean).join(tr("settings.listSeparator"))}
      style={[styles.row, !icon && !leading && styles.rowPlain, center && { justifyContent: "center" }]}
    >
      {content}
    </PressableScale>
  );
});

/** 單選列（右邊打勾） */
export const ChoiceRow = memo(function ChoiceRow({
  title,
  subtitle,
  selected,
  onSelect,
  trailing,
  leading,
}: {
  title: string;
  subtitle?: string;
  selected: boolean;
  onSelect: () => void;
  trailing?: ReactNode;
  leading?: ReactNode;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  return (
    <PressableScale
      onPress={selected ? undefined : onSelect}
      scaleTo={0.985}
      haptic={selected ? false : "select"}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={[title, subtitle].filter(Boolean).join(tr("settings.listSeparator"))}
      style={[styles.row, !leading && styles.rowPlain]}
    >
      {leading}
      <View style={styles.rowText}>
        <Text variant="body" numberOfLines={1} style={selected ? { fontWeight: "700" } : undefined}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" color="textMuted" numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
      <View style={styles.check}>{selected ? <Check size={22} color={c.primary} strokeWidth={3} /> : null}</View>
    </PressableScale>
  );
});

/** 開關列：整列都可以按 */
export const SwitchRow = memo(function SwitchRow({
  icon,
  iconColor = ICON.leaf,
  title,
  subtitle,
  on,
  onChange,
  disabled,
}: {
  icon?: LucideIcon;
  iconColor?: string;
  title: string;
  subtitle?: string;
  on: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const { tr } = useT();
  return (
    <PressableScale
      // 停用時不用 PressableScale 的 disabled（它會把整列調淡）；只淡文字與開關
      onPress={disabled ? undefined : () => onChange(!on)}
      scaleTo={disabled ? 1 : 0.985}
      haptic={disabled ? false : "select"}
      accessibilityRole="switch"
      accessibilityState={{ checked: on, disabled: !!disabled }}
      accessibilityLabel={[title, subtitle].filter(Boolean).join(tr("settings.listSeparator"))}
      style={[styles.row, !icon && styles.rowPlain]}
    >
      {icon ? <RowIcon icon={icon} color={iconColor} /> : null}
      <View style={[styles.rowText, disabled && { opacity: 0.55 }]}>
        <Text variant="body" numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" color="textMuted" numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Switch on={on} disabled={disabled} />
    </PressableScale>
  );
});

/** 空狀態（海豹由呼叫端放） */
export function Empty({ art, title, body }: { art: ReactNode; title: string; body?: string }) {
  return (
    <View style={styles.empty}>
      {art}
      <Text variant="headline" align="center" style={{ marginTop: 10, fontSize: 17 }}>
        {title}
      </Text>
      {body ? (
        <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 6, maxWidth: 300 }}>
          {body}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { position: "absolute", left: 0, right: 0, top: 0 },
  headerRow: { height: HEADER_H, flexDirection: "row", alignItems: "center", paddingHorizontal: 12 },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  smallTitle: { position: "absolute", left: 64, right: 64, alignItems: "center" },
  right: { marginLeft: "auto", minWidth: 40, alignItems: "flex-end" },
  bigTitle: { marginTop: 4, marginBottom: 6, marginLeft: 4, transformOrigin: "left" },
  group: { marginTop: 22 },
  groupTitle: { marginLeft: 16, marginBottom: 7, fontWeight: "600" },
  groupBox: { borderRadius: radii.lg, overflow: "hidden" },
  footer: { marginHorizontal: 16, marginTop: 8, lineHeight: 19 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, minHeight: 54, paddingVertical: 10 },
  rowPlain: { paddingLeft: 18 },
  rowIcon: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  rowText: { flex: 1, gap: 2 },
  value: { maxWidth: "45%" },
  check: { width: 24, alignItems: "center" },
  empty: { alignItems: "center", paddingTop: 48, paddingHorizontal: 24 },
});
