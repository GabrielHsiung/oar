/**
 * 小張照片點一下＝全螢幕看大圖（點任何地方關掉）；長按＝按住時預覽，放開就收起（像 IG 的長按預覽）。
 * 用法：<ZoomThumb photoRef=… style=…/> 取代直接放 <PhotoImage/> 的小縮圖。
 */
import { memo, useState } from "react";
import { Modal, Pressable, StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from "react-native";
import Animated, { FadeIn, FadeOut, ZoomIn } from "react-native-reanimated";
import { StatusBar } from "expo-status-bar";
import { PhotoImage } from "./PhotoImage";
import { haptics } from "@/lib/haptics";
import type { AvatarTone } from "@paipai/core/types";
import { useT } from "@/i18n";

export const PhotoLightbox = memo(function PhotoLightbox({ photoRef, open, onClose }: { photoRef: string | null; open: boolean; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const side = Math.min(width, height * 0.8);
  return (
    <Modal visible={open && !!photoRef} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <StatusBar style="light" />
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} testID="photo-lightbox">
        <Animated.View entering={FadeIn.duration(140)} exiting={FadeOut.duration(120)} style={[StyleSheet.absoluteFill, styles.backdrop]} />
        <View style={styles.center} pointerEvents="none">
          <Animated.View entering={ZoomIn.duration(180)}>
            <PhotoImage photoRef={photoRef} fit="contain" priority="high" style={{ width: side, height: side, backgroundColor: "transparent" }} />
          </Animated.View>
        </View>
      </Pressable>
    </Modal>
  );
});

export const ZoomThumb = memo(function ZoomThumb({ photoRef, tone, style, testID }: { photoRef: string | null; tone?: AvatarTone; style?: StyleProp<ViewStyle>; testID?: string }) {
  const { tr } = useT();
  const [open, setOpen] = useState(false);
  const [peek, setPeek] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => {
          haptics.light();
          setOpen(true);
        }}
        onLongPress={() => {
          haptics.select();
          setPeek(true);
        }}
        onPressOut={() => peek && setPeek(false)}
        delayLongPress={260}
        accessibilityRole="imagebutton"
        accessibilityLabel={tr("common.photos")}
        testID={testID}
      >
        <PhotoImage photoRef={photoRef} tone={tone} style={style} />
      </Pressable>
      <PhotoLightbox photoRef={photoRef} open={open || peek} onClose={() => (setOpen(false), setPeek(false))} />
    </>
  );
});

const styles = StyleSheet.create({
  backdrop: { backgroundColor: "rgba(5,10,20,0.92)" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
});
