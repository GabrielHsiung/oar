/**
 * 旅程成果卡（可以分享的那張圖）：拍立得相紙＋照片拼貼（最多 4 張，沒有照片用房間插畫）＋房名、期間、四格數字、
 * 「一起累積了 …」、結語、小海豹。畫面上看到的就是分享出去的（react-native-view-shot 擷取成 1080×1350 PNG），
 * 再用系統分享（expo-sharing：Android／iOS 都能分享圖片檔；不能用時退回 RN Share）。
 */
import { forwardRef, memo, useCallback, useRef, useState, type ComponentRef } from "react";
import { Platform, Share, StyleSheet, View } from "react-native";
import * as Sharing from "expo-sharing";
import { captureRef } from "react-native-view-shot";
import { shareImageWeb, sharePreparedWeb } from "@/lib/webShare";
import { Share2 } from "lucide-react-native";
import { CoverArt } from "@/features/room/CoverArt";
import { PhotoImage } from "@/features/social/PhotoImage";
import { haptics } from "@/lib/haptics";
import { palette, radii, shadow, tapes, useTheme } from "@/theme";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { cardStats, dateRangeText, totalText, type JourneySummary } from "./compute";
import { useT } from "@/i18n";

export const CARD_W = 320;
export const CARD_H = 400;

export const ShareCard = memo(
  forwardRef<ComponentRef<typeof View>, { summary: JourneySummary }>(function ShareCard({ summary }, ref) {
    const { tr } = useT();
    const { room } = summary;
    const ended = room.status === "ended";
    const photos = summary.photos.slice(-4);
    const stats = cardStats(summary);
    return (
      <View ref={ref} collapsable={false} style={[styles.card, { backgroundColor: "#fffdf8" }]}>
        <View style={styles.collage}>
          {photos.length === 0 ? (
            <View style={[styles.cell, { width: "100%", height: "100%" }]}>
              <CoverArt cover={room.cover} photo={room.coverPhoto} theme={room.theme} iconSize={52} />
            </View>
          ) : (
            photos.map((p, i) => {
              const n = photos.length;
              const w = n === 1 ? "100%" : n === 2 ? "50%" : i === 0 && n === 3 ? "100%" : "50%";
              const h = n <= 2 ? "100%" : i === 0 && n === 3 ? "55%" : n === 3 ? "45%" : "50%";
              return (
                <View key={p.id} style={[styles.cell, { width: w, height: h }]}>
                  <PhotoImage photoRef={p.photo} recyclingKey={`card-${p.id}`} style={StyleSheet.absoluteFill} priority="high" />
                </View>
              );
            })
          )}
          <View style={[styles.tape, { backgroundColor: tapes[0] }]} />
        </View>
        <View style={styles.body}>
          <Text variant="micro" style={{ color: palette.sea600, letterSpacing: 1 }}>
            {tr("summary.paipaiJourneyResults")}
          </Text>
          <Text variant="headline" numberOfLines={1} style={{ color: palette.ink900, marginTop: 2 }}>
            {room.name}
          </Text>
          <Text variant="micro" tabular style={{ color: palette.ink500, fontWeight: "600" }}>
            {dateRangeText(summary)}
          </Text>
          <View style={styles.stats}>
            {stats.map((s) => (
              <View key={s.label} style={styles.stat}>
                <Text tabular style={{ fontSize: 19, lineHeight: 24, fontWeight: "800", color: palette.ink900 }}>
                  {s.value}
                </Text>
                <Text variant="micro" style={{ color: palette.ink500, fontWeight: "600" }}>
                  {s.label}
                </Text>
              </View>
            ))}
          </View>
          <Text variant="caption" style={{ color: palette.ink700, marginTop: 6, marginRight: 52 }} numberOfLines={1}>
            {tr("summary.togetherWeLogged", { talText: totalText(summary) })}
          </Text>
          <Text variant="callout" style={{ color: palette.leaf600, fontWeight: "800", marginTop: 4, marginRight: 52 }} numberOfLines={1}>
            {ended ? tr("summary.weFinishedThisJourneyTogether") : tr("summary.wereMovingForwardTogether")}
          </Text>
        </View>
        <View style={styles.seal} pointerEvents="none">
          <Mascot mood="clap" size={52} />
        </View>
      </View>
    );
  }),
);

/** 「分享成果卡」：擷取 → 系統分享 */
export function ShareCardButton({ target, roomName }: { target: React.RefObject<ComponentRef<typeof View> | null>; roomName: string }) {
  const { tr } = useT();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const share = useCallback(async () => {
    if (busyRef.current || !target.current) return;
    busyRef.current = true;
    setBusy(true);
    haptics.light();
    try {
      if (Platform.OS === "web") {
        // 網頁版：上一次因為「離點擊太久」被 Safari 擋下 → 這次點擊直接分享做好的圖（lib/webShare.ts）
        const again = await sharePreparedWeb(`summary:${roomName}`, tr("summary.resultsOf", { roomName }));
        if (again) return;
      }
      const uri = await captureRef(target as unknown as Parameters<typeof captureRef>[0], { format: "png", quality: 1, width: 1080, height: 1350, result: "tmpfile" });
      if (Platform.OS === "web") {
        const r = await shareImageWeb(uri, { title: tr("summary.resultsOf", { roomName }), key: `summary:${roomName}` });
        if (r === "blocked") toast(tr("web.shareTapAgain"));
        else if (r === "downloaded") toast(tr("web.imageDownloaded"));
      } else if (await Sharing.isAvailableAsync().catch(() => false)) {
        await Sharing.shareAsync(uri, { mimeType: "image/png", UTI: "public.png", dialogTitle: tr("summary.shareTheResultsOf", { roomName }) });
      } else if (Platform.OS === "ios") {
        await Share.share({ url: uri, message: tr("summary.resultsOf", { roomName }) });
      } else {
        toast(tr("summary.thisDeviceCantShareImages"));
      }
    } catch {
      haptics.warning();
      toast(tr("summary.couldntMakeTheResultsCard"));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [target, roomName, toast, tr]);
  return <Button title={busy ? tr("summary.makingTheResultsCard") : tr("summary.shareResultsCard")} icon={busy ? undefined : <Share2 size={18} color="#fff" />} busy={busy} onPress={() => void share()} />;
}

/** 卡片外面的框（畫面上看起來像一張放在桌上的拍立得） */
export function CardStage({ children }: { children: React.ReactNode }) {
  const { c } = useTheme();
  return <View style={[styles.stage, shadow("float", c.shadow)]}>{children}</View>;
}

const styles = StyleSheet.create({
  stage: { alignSelf: "center", borderRadius: radii.xl, transform: [{ rotate: "-1.5deg" }] },
  card: { width: CARD_W, height: CARD_H, borderRadius: radii.xl, padding: 12, overflow: "hidden" },
  collage: { height: 200, borderRadius: 8, overflow: "hidden", flexDirection: "row", flexWrap: "wrap", backgroundColor: palette.sand100 },
  cell: { overflow: "hidden", borderWidth: 1, borderColor: "#fffdf8" },
  tape: { position: "absolute", top: -4, alignSelf: "center", left: CARD_W / 2 - 12 - 36, width: 72, height: 20, borderRadius: 2, transform: [{ rotate: "-4deg" }] },
  body: { paddingHorizontal: 6, paddingTop: 12 },
  stats: { flexDirection: "row", marginTop: 10, gap: 4 },
  stat: { flex: 1, alignItems: "center" },
  seal: { position: "absolute", right: 10, bottom: 6, transform: [{ rotate: "8deg" }] },
});
