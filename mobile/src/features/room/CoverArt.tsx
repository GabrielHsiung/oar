import { memo } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { BookOpen, Code2, Footprints, Mountain, PenLine, Sailboat, type LucideIcon } from "lucide-react-native";
import type { CoverKey } from "@paipai/core/types";
import { usePhotoSource } from "@/lib/photos";
import { palette } from "@/theme";
import { dur } from "@/theme/motion";
import { getRoomTheme } from "./theme";
import { localized, tr, useLocale } from "@/i18n";

export const COVER_KEYS: CoverKey[] = ["boat", "book", "run", "code", "pen", "mountain"];

export const COVER_LABEL: Record<CoverKey, string> = localized(() => ({
  boat: tr("common.setOff"),
  book: tr("room.reading"),
  run: tr("room.fitness"),
  code: tr("room.project"),
  pen: tr("room.learning"),
  mountain: tr("room.challenge"),
}));

const COVER_ICON: Record<CoverKey, LucideIcon> = {
  boat: Sailboat,
  book: BookOpen,
  run: Footprints,
  code: Code2,
  pen: PenLine,
  mountain: Mountain,
};

const COVER_SKY: Record<CoverKey, [string, string]> = {
  boat: [palette.sea100, palette.sea300],
  book: [palette.sun100, palette.sea100],
  run: [palette.leaf100, palette.sea100],
  code: [palette.sea50, palette.sea200],
  pen: [palette.sun100, "#ffe9c2"],
  mountain: [palette.sea100, palette.leaf100],
};

/** 插畫封面：天空漸層＋大圖示（主題房間用主題色） */
export const CoverIllustration = memo(function CoverIllustration({
  cover,
  theme,
  iconSize = 44,
  style,
}: {
  cover: CoverKey;
  theme?: string | null;
  iconSize?: number;
  style?: StyleProp<ViewStyle>;
}) {
  useLocale();
  const Icon = COVER_ICON[cover] ?? Sailboat;
  const t = getRoomTheme(theme);
  const sky: [string, string] = t ? [t.ramp[100], t.ramp[300]] : (COVER_SKY[cover] ?? COVER_SKY.boat);
  return (
    <LinearGradient colors={sky} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.center, style]}>
      <Icon size={iconSize} color={t ? t.ramp[600] : palette.sea600} strokeWidth={1.8} opacity={0.55} />
    </LinearGradient>
  );
});

/** 房間封面：有照片用照片（淡入、快取），否則插畫 */
export const CoverArt = memo(function CoverArt({
  cover,
  photo,
  theme,
  recyclingKey,
  iconSize,
}: {
  cover: CoverKey;
  photo?: string | null;
  theme?: string | null;
  recyclingKey?: string;
  iconSize?: number;
}) {
  useLocale();
  const src = usePhotoSource(photo ?? null);
  return (
    <View style={StyleSheet.absoluteFill}>
      <CoverIllustration cover={cover} theme={theme} iconSize={iconSize} />
      {src && (
        <Image
          source={{ uri: src.uri, cacheKey: src.cacheKey }}
          recyclingKey={recyclingKey}
          cachePolicy="memory-disk"
          transition={dur.fast}
          contentFit="cover"
          style={StyleSheet.absoluteFill}
          accessibilityIgnoresInvertColors
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({ center: { alignItems: "center", justifyContent: "center" } });
