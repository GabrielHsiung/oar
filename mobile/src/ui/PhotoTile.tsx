import { memo } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import { usePhotoSource } from "@/lib/photos";
import { radii, useTheme } from "@/theme";
import { Skeleton } from "./Skeleton";

/** 一張照片（照片參照 → 簽名網址 → expo-image，記憶體＋磁碟快取、淡入） */
export const PhotoTile = memo(function PhotoTile({ photoRef, id, style, radius = radii.md }: { photoRef: string; id: string; style?: StyleProp<ViewStyle>; radius?: number }) {
  const { c } = useTheme();
  const src = usePhotoSource(photoRef);
  return (
    <View style={[{ borderRadius: radius, overflow: "hidden", backgroundColor: c.surfaceMuted }, style]}>
      {src ? (
        <Image
          source={{ uri: src.uri, cacheKey: src.cacheKey }}
          recyclingKey={id}
          cachePolicy="memory-disk"
          transition={160}
          contentFit="cover"
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <Skeleton width="100%" height="100%" radius={radius} />
      )}
    </View>
  );
});
