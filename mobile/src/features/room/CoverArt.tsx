import { memo } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import type { CoverKey } from "@paipai/core/types";
import { usePhotoSource } from "@/lib/photos";
import { dur } from "@/theme/motion";
import { CoverScene } from "./CoverScenes";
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

/** 插畫封面：依主題畫的場景（CoverScenes.tsx）；特別主題房間再疊一層主題色 */
export const CoverIllustration = memo(function CoverIllustration({
  cover,
  theme,
  style,
}: {
  cover: CoverKey;
  theme?: string | null;
  /** 舊參數（以前是大圖示的尺寸），留著相容 */
  iconSize?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const t = getRoomTheme(theme);
  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      <CoverScene cover={COVER_KEYS.includes(cover) ? cover : "boat"} />
      {t && <View style={[StyleSheet.absoluteFill, { backgroundColor: t.ramp[300], opacity: 0.22 }]} />}
    </View>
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

