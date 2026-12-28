import { memo } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Image, type ImageContentFit } from "expo-image";
import type { AvatarTone } from "@paipai/core/types";
import { avatarTones, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { usePhoto } from "./bridge";

/**
 * 一張照片（RN-UX §4 PhotoImage）：照片參照 → 簽名網址 → expo-image。
 * memory-disk 快取、recyclingKey（FlashList 回收時不閃前一張）、160ms 淡入；
 * 拿網址中／載入中顯示作者頭像色的淡底（不是灰色骨架，捲動時比較不刺眼）。
 */
export const PhotoImage = memo(function PhotoImage({
  photoRef,
  recyclingKey,
  tone,
  style,
  fit = "cover",
  priority,
  onLoad,
  blur,
}: {
  /** 模糊半徑（分享圖的背景用） */
  blur?: number;
  photoRef: string | null | undefined;
  recyclingKey?: string;
  /** 作者頭像色：佔位底色 */
  tone?: AvatarTone;
  style?: StyleProp<ViewStyle>;
  fit?: ImageContentFit;
  priority?: "low" | "normal" | "high";
  /** 圖片畫出來了（限時動態等它載好才開始倒數） */
  onLoad?: () => void;
}) {
  const { c } = useTheme();
  const src = usePhoto(photoRef);
  const bg = tone ? avatarTones[tone]?.bg ?? c.surfaceMuted : c.surfaceMuted;
  return (
    <View style={[styles.box, { backgroundColor: bg }, style]}>
      {src && (
        <Image
          source={{ uri: src.uri, cacheKey: src.cacheKey }}
          recyclingKey={recyclingKey ?? photoRef ?? undefined}
          cachePolicy="memory-disk"
          transition={dur.fast}
          contentFit={fit}
          priority={priority}
          style={StyleSheet.absoluteFill}
          accessibilityIgnoresInvertColors
          onLoad={onLoad}
          blurRadius={blur}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({ box: { overflow: "hidden" } });
