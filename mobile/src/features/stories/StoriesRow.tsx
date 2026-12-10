/**
 * 朋友列＝限時動態環（RN-UX §5.1 第 2 列、§5.7、§5.8）。相機首頁放這個：
 *
 *   <StoriesRow height={friendsH} onPressMe={() => …聚焦快門…} />
 *
 * - 高度固定（84；螢幕矮傳 64，頭像改 44）；沒有朋友時換成同高度的細卡「找朋友一起拍 →」（不跳版）。
 * - 第一格永遠是「我」：今天拍過顯示我的最新照（點了看自己的限時動態），沒拍顯示＋（onPressMe）。
 * - 排序：計時中 → 有新照片沒看 → 看過 → 今天還沒拍；只在資料變了才重算，不在操作中途重排。
 * - 有照片／計時中 → 打開 /story/<userId>；今天還沒拍（虛線環）→ 直接開 PokeSheet（不是長按）。
 */
import { memo, useCallback, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { Plus } from "lucide-react-native";
import { palette, radii, useTheme } from "@/theme";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useSocialStore } from "@/features/social/bridge";
import { PokeSheet, type PokePerson } from "@/features/social/PokeSheet";
import { AvatarRing } from "./AvatarRing";
import { useFriends, type Friend } from "./useFriends";
import { useT } from "@/i18n";

type Item = { kind: "me"; friend: Friend | null } | { kind: "friend"; friend: Friend };

export const StoriesRow = memo(function StoriesRow({
  height = 84,
  onPressMe,
  onInvite,
}: {
  height?: number;
  /** 我今天還沒拍時點「我」（例如提示按快門） */
  onPressMe?: () => void;
  /** 沒有朋友時的「找朋友一起拍 →」（預設：去旅程頁） */
  onInvite?: () => void;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const { state } = useSocialStore();
  const { me, friends } = useFriends(state);
  const [poke, setPoke] = useState<PokePerson | null>(null);
  const compact = height < 76;
  const size = compact ? 44 : 56;

  const items = useMemo<Item[]>(() => [{ kind: "me", friend: me }, ...friends.map((f) => ({ kind: "friend" as const, friend: f }))], [me, friends]);

  const open = useCallback(
    (f: Friend, isMe: boolean) => {
      if (f.stories.length || f.session) {
        router.push({ pathname: "/story/[userId]", params: { userId: f.userId } });
        return;
      }
      if (isMe) {
        onPressMe?.();
        return;
      }
      setPoke({ userId: f.userId, roomIds: f.roomIds, profile: f.profile, session: f.session, sessionTask: f.sessionTask, todayCount: 0 });
    },
    [onPressMe],
  );

  if (state && friends.length === 0) {
    return (
      <View style={[styles.emptyWrap, { height }]}>
        <MeCell friend={me} size={size} compact={compact} onPress={() => me && open(me, true)} />
        <PressableScale
          haptic="light"
          onPress={onInvite ?? (() => router.push("/(tabs)/rooms"))}
          style={[styles.invite, { height: size, backgroundColor: c.surface, borderColor: c.line }]}
          accessibilityLabel={tr("stories.findFriendsToSnapWith")}
        >
          <Text variant="callout" style={{ fontWeight: "700", color: c.primary }}>
            {tr("stories.findFriendsToSnapWith2")}
          </Text>
        </PressableScale>
      </View>
    );
  }

  return (
    <View style={{ height }}>
      <FlashList
        horizontal
        data={items}
        keyExtractor={(it) => (it.kind === "me" ? "me" : it.friend.userId)}
        getItemType={(it) => it.kind}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.list}
        renderItem={({ item }) =>
          item.kind === "me" ? (
            <MeCell friend={item.friend} size={size} compact={compact} onPress={() => item.friend && open(item.friend, true)} />
          ) : (
            <FriendCell friend={item.friend} size={size} compact={compact} onPress={open} />
          )
        }
      />
      <PokeSheet person={poke} onClose={() => setPoke(null)} />
    </View>
  );
});

const MeCell = memo(function MeCell({ friend, size, compact, onPress }: { friend: Friend | null; size: number; compact: boolean; onPress: () => void }) {
  const { tr } = useT();
  const latest = friend?.stories[friend.stories.length - 1]?.photo ?? null;
  return (
    <PressableScale haptic="light" testID="story-me" onPress={onPress} style={[styles.cell, { width: size + 16 }]} accessibilityLabel={latest ? tr("stories.seeMyStory") : tr("stories.iHaventSnappedToday")}>
      <View>
        <AvatarRing profile={friend?.profile} ring={friend?.session ? "live" : latest ? "seen" : "none"} size={size} photo={latest} />
        {!latest && !friend?.session && (
          <View style={[styles.plus, { width: size * 0.36, height: size * 0.36, borderRadius: size }]}>
            <Plus size={size * 0.24} strokeWidth={3} color={palette.white} />
          </View>
        )}
      </View>
      {!compact && (
        <Text variant="micro" numberOfLines={1} style={styles.name}>
          {tr("common.me")}
        </Text>
      )}
    </PressableScale>
  );
});

const FriendCell = memo(function FriendCell({ friend, size, compact, onPress }: { friend: Friend; size: number; compact: boolean; onPress: (f: Friend, isMe: boolean) => void }) {
  const { tr } = useT();
  const name = friend.profile?.displayName ?? tr("common.friend");
  const label =
    friend.ring === "live" ? tr("stories.isDoing", { name, v: friend.sessionTask?.title ?? tr("common.timer") }) : friend.ring === "new" ? tr("stories.hasNewPhotos", { name, unseen: friend.unseen }) : friend.ring === "seen" ? tr("stories.sStory", { name }) : tr("stories.hasntSnappedTodayKnockKnock", { name });
  return (
    <PressableScale haptic="light" testID="story-friend" onPress={() => onPress(friend, false)} style={[styles.cell, { width: size + 16 }]} accessibilityLabel={label}>
      <AvatarRing profile={friend.profile} ring={friend.ring} size={size} />
      {!compact && (
        <Text variant="micro" numberOfLines={1} color={friend.ring === "none" ? "textMuted" : "text"} style={[styles.name, { fontWeight: friend.ring === "new" ? "800" : "600" }]}>
          {name}
        </Text>
      )}
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  list: { paddingHorizontal: 10 },
  cell: { alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 4 },
  name: { maxWidth: 64, fontSize: 11 },
  plus: { position: "absolute", right: -2, bottom: -2, backgroundColor: palette.sea500, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: palette.white },
  emptyWrap: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, gap: 8 },
  invite: { flex: 1, borderRadius: radii.pill, borderWidth: StyleSheet.hairlineWidth, alignItems: "center", justifyContent: "center", marginRight: 6 },
});
