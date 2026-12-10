import { memo, useEffect, useImperativeHandle, useRef, type ComponentType, type Ref } from "react";
import { StyleSheet, View } from "react-native";
import * as Device from "expo-device";
import { Image } from "expo-image";
import { demoPhotoUri, demoSamplePhoto } from "@/data/demo";
import { Text } from "@/ui/Text";
import type { CameraBoxHandle, CameraStatus } from "./CameraBox";

/**
 * 示範建置（EXPO_PUBLIC_DEMO=1）在模擬器上的「相機」：方框顯示範例照片，快門拍到下一張範例照片。
 * 真的手機（Device.isDevice）照樣用真的相機。只會被 CameraBox.tsx 的常數條件 require（一般建置不打包）。
 */
const DemoCameraBox = memo(function DemoCameraBox({ ref, onStatus }: { ref?: Ref<CameraBoxHandle>; onStatus: (s: CameraStatus) => void }) {
  const n = useRef(0);
  useEffect(() => onStatus("live"), [onStatus]);
  useImperativeHandle(ref, () => ({
    async take() {
      n.current = (n.current + 1) % 8;
      return demoSamplePhoto(n.current);
    },
  }));
  return (
    <View testID="camera-demo" style={StyleSheet.absoluteFill}>
      <Image source={{ uri: demoPhotoUri("demo:0") ?? undefined }} contentFit="cover" style={StyleSheet.absoluteFill} />
      <View style={styles.badge} pointerEvents="none">
        <Text variant="micro" style={styles.badgeText}>
          DEMO
        </Text>
      </View>
    </View>
  );
});

/** 模擬器（沒有真的相機）用範例照片相機，真的手機用原本的 */
export function pickCameraBox<T>(real: T): T {
  return Device.isDevice ? real : (DemoCameraBox as ComponentType<never> as T);
}

const styles = StyleSheet.create({
  badge: { position: "absolute", top: 10, left: 10, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: "rgba(0,0,0,0.35)" },
  badgeText: { color: "#fff", fontWeight: "700" },
});
