import { memo } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import type { Profile } from "@paipai/core/types";
import { usePhotoSource } from "@/lib/photos";
import { avatarTones } from "@/theme";
import { Text } from "./Text";

/** 圓形頭像：有照片顯示照片（淡入），沒有時顯示名字第一個字＋頭像色 */
export const Avatar = memo(function Avatar({
  profile,
  size = 40,
  ring,
  style,
}: {
  profile: Pick<Profile, "displayName" | "avatarTone" | "avatarPhoto"> | null | undefined;
  size?: number;
  /** 外圈顏色（選中、計時中） */
  ring?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const tone = avatarTones[profile?.avatarTone ?? "sea"] ?? avatarTones.sea;
  const src = usePhotoSource(profile?.avatarPhoto);
  const initial = [...(profile?.displayName ?? "").trim()][0] ?? "";
  return (
    <View
      style={[
        { width: size, height: size, borderRadius: size / 2, backgroundColor: tone.bg },
        styles.center,
        ring && { borderWidth: Math.max(2, size / 22), borderColor: ring },
        style,
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Text style={{ color: tone.fg, fontSize: size * 0.42, lineHeight: size * 0.52, fontWeight: "700" }}>{initial}</Text>
      {src && (
        <Image
          source={{ uri: src.uri, cacheKey: src.cacheKey }}
          cachePolicy="memory-disk"
          transition={160}
          contentFit="cover"
          style={[StyleSheet.absoluteFill, { borderRadius: size / 2 }]}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({ center: { alignItems: "center", justifyContent: "center", overflow: "hidden" } });
