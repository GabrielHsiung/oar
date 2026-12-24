import { useCallback, useMemo, useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft } from "lucide-react-native";
import { snapFeed, type FeedPost } from "@paipai/core/selectors";
import { selectState, useData } from "@/data/store";
import { goBack, Empty } from "@/features/settings/ui";
import { usePendingHidden } from "@/features/social/pendingDelete";
import { UndoBar } from "@/features/social/UndoBar";
import { PhotoViewer } from "@/features/viewer/PhotoViewer";
import { PhotoImage } from "@/features/social/PhotoImage";
import { shadow, useTheme } from "@/theme";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Skeleton } from "@/ui/Skeleton";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";

const GAP = 3;

/** 我 › 我的照片 › 看全部：3 欄方格（FlashList），點一張開「我的貼文」面板 */
export default function MyPhotosScreen() {
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const state = useData(selectState);
  const [open, setOpen] = useState<number | null>(null);
  const hidden = usePendingHidden();
  const photos = useMemo(() => (state ? snapFeed(state).filter((p) => p.userId === state.currentUserId && !hidden.has(p.id)) : null), [state, hidden]);
  const cell = Math.floor((width - GAP * 2) / 3);

  const renderItem = useCallback(
    ({ item, index }: { item: FeedPost; index: number }) => (
      // 3 欄等寬、中間 3pt 縫：左欄右邊讓 2、中欄兩邊各 1、右欄左邊讓 2
      <View style={{ paddingLeft: [0, 1, 2][index % 3], paddingRight: [2, 1, 0][index % 3], paddingBottom: GAP }}>
        <PressableScale haptic="light" scaleTo={0.96} onPress={() => setOpen(index)} accessibilityLabel={item.caption || tr("settings.photo", { v: index + 1 })} style={{ aspectRatio: 1 }} testID={`photos-photo-${index}`}>
          <PhotoImage photoRef={item.photo} recyclingKey={item.id} style={StyleSheet.absoluteFill} />
        </PressableScale>
      </View>
    ),
    [tr],
  );

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <PressableScale onPress={goBack} haptic="select" hitSlop={8} accessibilityLabel={tr("common.back")} testID="photos-back" style={[styles.back, { backgroundColor: c.surface }, shadow("press", c.shadow)]}>
          <ChevronLeft size={24} color={c.text} strokeWidth={2.4} />
        </PressableScale>
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text variant="bodyStrong">{tr("settings.myPhotos")}</Text>
          {photos ? (
            <Text variant="micro" color="textMuted" tabular>
              {tr("settings.photos", { count: photos.length })}</Text>
          ) : null}
        </View>
        <View style={{ width: 40 }} />
      </View>

      {photos === null ? (
        <View style={styles.grid}>
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} width={cell} height={cell} radius={0} />
          ))}
        </View>
      ) : photos.length === 0 ? (
        <View style={{ paddingHorizontal: 24 }}>
          <Empty art={<Mascot mood="sleepy" size={96} />} title={tr("settings.noPhotosYet")} body={tr("settings.tapTheShutterForYour")} />
          <Button title={tr("settings.takeAPhoto")} onPress={() => router.navigate("/")} style={{ marginTop: 22 }} />
        </View>
      ) : (
        <FlashList
          data={photos}
          numColumns={3}
          keyExtractor={(p) => p.id}
          renderItem={renderItem}
          extraData={tr}
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          showsVerticalScrollIndicator={false}
        />
      )}
      <PhotoViewer posts={photos ?? []} index={open} onClose={() => setOpen(null)} />
      <UndoBar />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingBottom: 8, minHeight: 52 },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
});
