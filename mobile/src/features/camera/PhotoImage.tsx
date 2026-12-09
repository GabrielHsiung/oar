import { memo } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import { palette } from "@/theme";
import { usePhoto } from "./bridge";

/**
 * 照片參照（sb:／pending:／file://）→ expo-image：記憶體＋磁碟快取、recyclingKey、160ms 淡入；
 * 還沒拿到網址時是淡色底（不轉圈）。
 */
export const PhotoImage = memo(function PhotoImage({
  photoRef,
  id,
  style,
  transition = 160,
}: {
  photoRef: string | null | undefined;
  id: string;
  style?: StyleProp<ViewStyle>;
  transition?: number;
}) {
  const src = usePhoto(photoRef);
  return (
    <View style={[{ overflow: "hidden", backgroundColor: palette.sand200 }, style]}>
      {src && (
        <Image
          source={{ uri: src.uri, cacheKey: src.cacheKey }}
          recyclingKey={id}
          cachePolicy="memory-disk"
          transition={transition}
          contentFit="cover"
          style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }}
        />
      )}
    </View>
  );
});
