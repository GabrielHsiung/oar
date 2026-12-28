/**
 * 一點就把一張照片做成限時動態圖（像 PicPet）：
 * 9:16 畫布＝模糊的照片當背景＋中間白框卡片（照片、誰、哪個旅程第幾天、幾點）＋底部「拍拍」。
 * 畫面上看到的就是分享出去的那張（view-shot 擷取 1080×1920 → 系統分享：IG 限時動態、LINE、存相簿）。
 */
import { memo, useRef, useState, type ComponentRef } from "react";
import { Modal, Platform, Share, StyleSheet, View, useWindowDimensions } from "react-native";
import * as Sharing from "expo-sharing";
import { StatusBar } from "expo-status-bar";
import { captureRef } from "react-native-view-shot";
import { shareImageWeb, sharePreparedWeb } from "@/lib/webShare";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CircleFadingPlus, X } from "lucide-react-native";
import { getProfile, getRoom } from "@paipai/core/selectors";
import { selectState, useData } from "@/data/store";
import { PhotoImage } from "@/features/social/PhotoImage";
import { Mascot } from "@/ui/Mascot";
import { formatTimeOfDay } from "@/i18n/format";
import { haptics } from "@/lib/haptics";
import { palette } from "@/theme";
import { Button } from "@/ui/Button";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { useT } from "@/i18n";

export interface StoryShareTarget {
  photo: string;
  userId: string;
  roomId: string;
  caption: string;
  createdAt: string;
  date: string;
}

/** 第幾天（從旅程開始日算起，第一天＝1） */
function dayOf(start: string, date: string): number {
  const a = Date.UTC(+start.slice(0, 4), +start.slice(5, 7) - 1, +start.slice(8, 10));
  const b = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10));
  return Math.max(1, Math.round((b - a) / 86400000) + 1);
}

export const PostStoryShare = memo(function PostStoryShare({ target, onClose }: { target: StoryShareTarget | null; onClose: () => void }) {
  const { tr } = useT();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const state = useData(selectState);
  const canvas = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState(false);

  // 畫布：9:16，盡量大但留出上下按鈕
  const H = Math.min(height - insets.top - insets.bottom - 150, ((width - 40) * 16) / 9);
  const W = (H * 9) / 16;
  const u = W / 360;

  const t = target;
  const profile = t && state ? getProfile(state, t.userId) : undefined;
  const room = t && state ? getRoom(state, t.roomId) : undefined;
  const day = t && room ? dayOf(room.startDate, t.date) : 1;
  const caption = t && t.caption && t.caption !== "📷" ? t.caption : "";

  const share = async () => {
    if (busy || !canvas.current) return;
    setBusy(true);
    haptics.light();
    const key = `post-story:${t?.photo ?? ""}`;
    try {
      if (Platform.OS === "web") {
        // 網頁版：上一次被 Safari 擋（離點擊太久）→ 這次點擊直接分享做好的圖
        const again = await sharePreparedWeb(key, tr("share.toStory"));
        if (again) return;
      }
      const uri = await captureRef(canvas as unknown as Parameters<typeof captureRef>[0], { format: "png", quality: 1, width: 1080, height: 1920, result: "tmpfile" });
      if (Platform.OS === "web") {
        const r = await shareImageWeb(uri, { title: tr("share.toStory"), key });
        if (r === "blocked") toast(tr("web.shareTapAgain"));
        else if (r === "downloaded") toast(tr("web.imageDownloaded"));
      } else if (await Sharing.isAvailableAsync().catch(() => false)) {
        await Sharing.shareAsync(uri, { mimeType: "image/png", UTI: "public.png", dialogTitle: tr("share.toStory") });
      } else if (Platform.OS === "ios") {
        await Share.share({ url: uri });
      } else {
        toast(tr("storycards.cantShare"));
      }
    } catch {
      haptics.warning();
      toast(tr("storycards.couldntMake"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={!!t} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <StatusBar style="light" />
      <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]} testID="story-share">
        <View style={[styles.top, { width: W }]}>
          <Text variant="bodyStrong" style={{ color: palette.white }}>
            {tr("share.preview")}
          </Text>
          <PressableScale onPress={onClose} hitSlop={12} accessibilityLabel={tr("common.close")} style={styles.close} testID="story-share-close">
            <X size={22} color={palette.white} strokeWidth={2.6} />
          </PressableScale>
        </View>

        {t && (
          <View style={{ width: W, height: H, borderRadius: 18 * u, overflow: "hidden" }}>
            <View ref={canvas} collapsable={false} style={{ width: W, height: H, backgroundColor: palette.ink900 }}>
              {/* 背景：同一張照片放大＋模糊＋壓暗 */}
              <PhotoImage photoRef={t.photo} blur={28} style={StyleSheet.absoluteFill} />
              <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(10,20,35,0.28)" }]} />

              <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: 22 * u }}>
                <View style={[styles.card, { borderRadius: 26 * u, padding: 12 * u }]}>
                  <PhotoImage photoRef={t.photo} tone={profile?.avatarTone} priority="high" style={{ width: "100%", aspectRatio: 1, borderRadius: 18 * u }} />
                  <View style={[styles.meta, { marginTop: 12 * u, paddingHorizontal: 4 * u }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 17 * u, fontWeight: "800", color: palette.ink900 }} numberOfLines={1}>
                        {room?.name ?? ""}
                      </Text>
                      <Text style={{ fontSize: 13 * u, fontWeight: "700", color: palette.ink500, marginTop: 2 * u }} numberOfLines={1}>
                        {tr("share.dayN", { n: day })}
                      </Text>
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={{ fontSize: 17 * u, fontWeight: "800", color: palette.ink900 }} tabular>
                        {formatTimeOfDay(t.createdAt)}
                      </Text>
                      <Text style={{ fontSize: 13 * u, fontWeight: "700", color: palette.ink500, marginTop: 2 * u }} numberOfLines={1}>
                        {tr("share.by", { name: profile?.displayName ?? "" })}
                      </Text>
                    </View>
                  </View>
                  {!!caption && (
                    <Text style={{ fontSize: 14 * u, color: palette.ink700, marginTop: 8 * u, paddingHorizontal: 4 * u }} numberOfLines={2}>
                      {caption}
                    </Text>
                  )}
                </View>
              </View>

              {/* 浮水印 */}
              <View style={[styles.brand, { bottom: 26 * u, gap: 6 * u }]}>
                <Mascot mood="happy" size={26 * u} />
                <Text style={{ fontSize: 16 * u, fontWeight: "900", color: palette.white, letterSpacing: 0.5 }}>拍拍 Paipai</Text>
              </View>
            </View>
          </View>
        )}

        <View style={{ width: W, marginTop: 16 }}>
          <Button title={busy ? tr("storycards.making") : tr("share.toStory")} icon={<CircleFadingPlus size={20} color={palette.white} />} onPress={share} busy={busy} testID="story-share-go" />
        </View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0b1220", alignItems: "center" },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.14)" },
  card: { backgroundColor: "rgba(255,255,255,0.94)" },
  meta: { flexDirection: "row", alignItems: "center", gap: 10 },
  brand: { position: "absolute", left: 0, right: 0, flexDirection: "row", alignItems: "center", justifyContent: "center" },
});
