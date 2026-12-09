import { memo, useCallback } from "react";
import { StyleSheet, View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import { ChevronRight } from "lucide-react-native";
import type { FeedPost } from "@paipai/core/selectors";
import type { Profile } from "@paipai/core/types";
import { seeded } from "@/features/rooms/RoomPolaroid";
import { PhotoImage } from "@/features/social/PhotoImage";
import { postTime } from "@/features/social/time";
import { shadow, useTheme } from "@/theme";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";

const H = 168;
const PHOTO = 128;
const W = PHOTO + 12;
const GAP = 12;

type Item = { kind: "post"; post: FeedPost; author?: Profile } | { kind: "all"; count: number };

/**
 * 房間首頁的照片：橫捲拍立得（高 160 左右，每張 snap，**不自動播**）。最後一張「看全部 ›」。
 * 點照片 → PostSheet（留言）。
 */
export const PhotoStrip = memo(function PhotoStrip({
  posts,
  profiles,
  total,
  onOpen,
  onAll,
}: {
  posts: FeedPost[];
  profiles: Map<string, Profile>;
  total: number;
  onOpen: (post: FeedPost) => void;
  onAll: () => void;
}) {
  const { c } = useTheme();
  const data: Item[] = [...posts.map((post) => ({ kind: "post" as const, post, author: profiles.get(post.userId) })), { kind: "all", count: total }];

  const renderItem = useCallback(
    ({ item }: { item: Item }) => {
      if (item.kind === "all")
        return (
          <PressableScale haptic="light" onPress={onAll} style={[styles.all, { backgroundColor: c.surface }, shadow("card", c.shadow)]} accessibilityLabel="看全部照片">
            <Text variant="bodyStrong">看全部</Text>
            <Text variant="caption" color="textMuted">
              {item.count} 張
            </Text>
            <ChevronRight size={18} color={c.textMuted} />
          </PressableScale>
        );
      const tilt = seeded(item.post.id) * 2.5;
      const name = item.author?.displayName ?? "成員";
      return (
        <PressableScale
          haptic="light"
          tilt={tilt}
          scaleTo={1.02}
          onPress={() => onOpen(item.post)}
          accessibilityLabel={`${name} 的照片${item.post.caption ? `：${item.post.caption}` : ""}，${postTime(item.post.createdAt)}`}
          style={styles.cell}
        >
          <View style={[styles.paper, { backgroundColor: c.paper }, shadow("card", c.shadow)]}>
            <PhotoImage photoRef={item.post.photo} recyclingKey={item.post.id} tone={item.author?.avatarTone} style={styles.photo} />
            <Text variant="micro" numberOfLines={1} style={{ marginTop: 5, fontWeight: "600" }}>
              {name} · {postTime(item.post.createdAt)}
            </Text>
          </View>
        </PressableScale>
      );
    },
    [c, onAll, onOpen],
  );

  return (
    <View style={{ height: H }}>
      <FlashList
        horizontal
        data={data}
        keyExtractor={(i) => (i.kind === "all" ? "all" : i.post.id)}
        getItemType={(i) => i.kind}
        renderItem={renderItem}
        showsHorizontalScrollIndicator={false}
        snapToInterval={W + GAP}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 6 }}
        ItemSeparatorComponent={Sep}
      />
    </View>
  );
});

const Sep = () => <View style={{ width: GAP }} />;

const styles = StyleSheet.create({
  cell: { width: W, paddingVertical: 4 },
  paper: { padding: 6, paddingBottom: 8, borderRadius: 6 },
  photo: { width: PHOTO, height: PHOTO, borderRadius: 3 },
  all: { width: 96, height: PHOTO + 34, marginTop: 4, borderRadius: 14, alignItems: "center", justifyContent: "center", gap: 2 },
});
