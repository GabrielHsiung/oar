import { useMemo, useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import Constants from "expo-constants";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Bell, ChevronRight, Globe, LogOut, MessageCircleHeart, Pencil, type LucideIcon } from "lucide-react-native";
import { bestStreak, getMyRooms, getProfile, snapFeed } from "@paipai/core/selectors";
import { selectState, useData } from "@/data/store";
import { TAB_BAR_HEIGHT } from "@/features/nav/TabBar";
import { useAuth } from "@/lib/auth";
import { haptics } from "@/lib/haptics";
import { openWeb } from "@/lib/web";
import { palette, radii, shadow, space, useTheme } from "@/theme";
import { Avatar } from "@/ui/Avatar";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Mascot } from "@/ui/Mascot";
import { PhotoTile } from "@/ui/PhotoTile";
import { PressableScale } from "@/ui/PressableScale";
import { Screen } from "@/ui/Screen";
import { Sheet } from "@/ui/Sheet";
import { Skeleton } from "@/ui/Skeleton";
import { Text } from "@/ui/Text";

/** 我：個人卡在上（頭像、名字、一句話）、我的數字、我的照片；設定在下（M0 先開網頁版） */
export default function MeScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { session, signOut } = useAuth();
  const state = useData(selectState);
  const [confirm, setConfirm] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const view = useMemo(() => {
    if (!state) return null;
    const me = getProfile(state, state.currentUserId) ?? null;
    const mine = snapFeed(state).filter((p) => p.userId === state.currentUserId);
    return { me, photos: mine.slice(0, 9), photoCount: mine.length, best: bestStreak(state).days, rooms: getMyRooms(state).length };
  }, [state]);

  const cell = (width - space.page * 2 - 8 * 2) / 3;

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.page, paddingTop: 10, paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 32 }} showsVerticalScrollIndicator={false}>
        <Text variant="title" accessibilityRole="header" style={{ marginBottom: 14 }}>
          我
        </Text>

        {/* 個人卡 */}
        <Card style={styles.profile}>
          {view ? (
            <Animated.View entering={FadeIn.duration(200)} style={styles.profileRow}>
              <Avatar profile={view.me} size={80} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text variant="headline" numberOfLines={1}>
                  {view.me?.displayName || session?.user.email?.split("@")[0] || "我"}
                </Text>
                <Text variant="caption" color="textMuted" numberOfLines={2}>
                  {view.me?.bio || "寫一句話介紹自己"}
                </Text>
              </View>
              <PressableScale onPress={() => openWeb("/me")} accessibilityLabel="編輯個人資料" style={[styles.edit, { backgroundColor: c.primarySoft }]}>
                <Pencil size={18} color={c.primaryPressed} />
              </PressableScale>
            </Animated.View>
          ) : (
            <View style={styles.profileRow}>
              <Skeleton width={80} height={80} radius={40} />
              <View style={{ flex: 1, gap: 8 }}>
                <Skeleton width="60%" height={20} />
                <Skeleton width="85%" height={14} />
              </View>
            </View>
          )}
        </Card>

        {/* 我的數字 */}
        <View style={styles.stats}>
          <Stat emoji="🔥" value={view?.best} label="最長連續" unit="天" />
          <Stat emoji="📷" value={view?.photoCount} label="照片" unit="張" />
          <Stat emoji="⛵" value={view?.rooms} label="旅程" unit="個" />
        </View>

        {/* 我的照片 */}
        <Text variant="section" color="textMuted" style={styles.sectionTitle}>
          我的照片
        </Text>
        {view && view.photos.length === 0 ? (
          <Card style={styles.noPhotos}>
            <Mascot mood="sleepy" size={64} />
            <Text variant="callout" color="textMuted" style={{ flex: 1 }}>
              還沒有照片，按下面的快門拍第一張吧！
            </Text>
          </Card>
        ) : (
          <View style={styles.grid}>
            {(view?.photos ?? Array.from({ length: 6 }, () => null)).map((p, i) =>
              p ? (
                <PhotoTile key={p.id} id={p.id} photoRef={p.photo} style={{ width: cell, height: cell }} />
              ) : (
                <Skeleton key={i} width={cell} height={cell} radius={radii.md} />
              ),
            )}
          </View>
        )}

        {/* 設定（M0：先開網頁版；M2 搬成原生 push 頁） */}
        <Text variant="section" color="textMuted" style={styles.sectionTitle}>
          設定
        </Text>
        <View style={[styles.group, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
          <Row icon={Bell} color={palette.sea500} title="通知與敲一下" onPress={() => openWeb("/me")} />
          <Divider />
          <Row icon={MessageCircleHeart} color={palette.coral400} title="意見回饋" onPress={() => openWeb("/me")} />
          <Divider />
          <Row icon={Globe} color={palette.leaf500} title="打開網頁版" onPress={() => openWeb("/rooms")} />
        </View>

        <Button
          title="登出"
          variant="secondary"
          icon={<LogOut size={20} color={c.text} />}
          onPress={() => setConfirm(true)}
          style={{ marginTop: 24 }}
        />
        <Text variant="micro" color="textFaint" align="center" style={{ marginTop: 18 }}>
          拍拍 Paipai · {Constants.expoConfig?.version ?? "0.1.0"}
          {session?.user.email ? ` · ${session.user.email}` : ""}
        </Text>
      </ScrollView>

      <Sheet open={confirm} onClose={() => setConfirm(false)}>
        <View style={{ alignItems: "center", gap: 6 }}>
          <Mascot mood="sleepy" size={84} />
          <Text variant="headline" align="center" style={{ marginTop: 6 }}>
            要登出嗎？
          </Text>
          <Text variant="callout" color="textMuted" align="center">
            照片和紀錄都在雲端，之後登入就回來了。
          </Text>
        </View>
        <View style={{ gap: 10, marginTop: 22 }}>
          <Button
            title="登出"
            variant="danger"
            busy={leaving}
            onPress={async () => {
              setLeaving(true);
              haptics.medium();
              await signOut();
              setLeaving(false);
              setConfirm(false);
            }}
          />
          <Button title="先不要" variant="ghost" onPress={() => setConfirm(false)} />
        </View>
      </Sheet>
    </Screen>
  );
}

function Stat({ emoji, value, label, unit }: { emoji: string; value: number | undefined; label: string; unit: string }) {
  return (
    <Card style={styles.stat} padded={false}>
      <Text style={{ fontSize: 20 }}>{emoji}</Text>
      {value === undefined ? (
        <Skeleton width={36} height={22} style={{ marginVertical: 3 }} />
      ) : (
        <Text variant="headline" tabular>
          {value}
          <Text variant="caption" color="textMuted">
            {" "}
            {unit}
          </Text>
        </Text>
      )}
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
    </Card>
  );
}

function Row({ icon: Icon, color, title, onPress, right }: { icon: LucideIcon; color: string; title: string; onPress: () => void; right?: ReactNode }) {
  const { c } = useTheme();
  return (
    <PressableScale onPress={onPress} scaleTo={0.98} accessibilityLabel={title} style={styles.row}>
      <View style={[styles.rowIcon, { backgroundColor: color }]}>
        <Icon size={18} color="#fff" strokeWidth={2.4} />
      </View>
      <Text variant="body" style={{ flex: 1 }}>
        {title}
      </Text>
      {right ?? <ChevronRight size={20} color={c.textFaint} />}
    </PressableScale>
  );
}

function Divider() {
  const { c } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth * 2, backgroundColor: c.line, marginLeft: 58 }} />;
}

const styles = StyleSheet.create({
  profile: { paddingVertical: 20 },
  profileRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  edit: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  stats: { flexDirection: "row", gap: 10, marginTop: 14 },
  stat: { flex: 1, alignItems: "center", paddingVertical: 14, gap: 2 },
  sectionTitle: { marginTop: 26, marginBottom: 10, marginLeft: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  noPhotos: { flexDirection: "row", alignItems: "center", gap: 14 },
  group: { borderRadius: radii.card, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, height: 56 },
  rowIcon: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center" },
});
