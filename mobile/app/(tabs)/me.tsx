import { memo, useCallback, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Constants from "expo-constants";
import { router, type Href } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeIn, FadeInDown, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Ban,
  Bell,
  ChevronRight,
  Clock3,
  CloudOff,
  Globe,
  ImageIcon,
  Info,
  KeyRound,
  LogOut,
  MessageSquareHeart,
  Pencil,
  Quote,
  Sparkles,
  Star,
  Vibrate,
} from "lucide-react-native";
import { getFrame } from "@paipai/core/frames";
import { bestStreak, getMyRooms, getProfile, myBlockedPeople, snapFeed } from "@paipai/core/selectors";
import { selectState, useData, useSync } from "@/data/store";
import { RecapEntry } from "@/features/recap/RecapEntry";
import { TAB_BAR_HEIGHT } from "@/features/nav/TabBar";
import { usePlan } from "@/features/settings/hooks";
import { nudgeSummary, timezoneSummary, useHapticsPref } from "@/features/settings/prefs";
import { RatingSheet, SignOutSheet } from "@/features/settings/sheets";
import { Group, ICON, Row, SwitchRow } from "@/features/settings/ui";
import { usePendingHidden } from "@/features/social/pendingDelete";
import { UndoBar } from "@/features/social/UndoBar";
import { PhotoViewer } from "@/features/viewer/PhotoViewer";
import { PhotoImage } from "@/features/social/PhotoImage";
import { StreakSheet } from "@/features/social/StreakSheet";
import { useAuth } from "@/lib/auth";
import { haptics } from "@/lib/haptics";
import { palette, radii, shadow, space, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { Avatar } from "@/ui/Avatar";
import { Card } from "@/ui/Card";
import { useEncouragePrefs } from "@/ui/EncourageLine";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Screen } from "@/ui/Screen";
import { Skeleton } from "@/ui/Skeleton";
import { Text } from "@/ui/Text";
import { LOCALES, useLanguagePref, useLocale, useT } from "@/i18n";

const GRID_GAP = 6;

function chunk<T>(list: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n));
  return out;
}
const go = (href: string) => router.push(href as Href);

/**
 * 我（RN-UX §6.8）：先是個人頁（頭像、名字、一句話、數字、我的照片），設定在下面，
 * 分組清單、iOS 風圓角群組，細節一律 push（右滑返回），會改到東西的動作先用面板確認。危險的動作放最下面。
 */
export default function MeScreen() {
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const { session } = useAuth();
  const state = useData(selectState);
  const sync = useSync();
  const { isPlus, until } = usePlan();
  const [lang] = useLanguagePref();
  const langLabel = lang === "system" ? tr("language.system") : LOCALES[lang].meta.nativeName;
  const [hapticsOn, setHapticsOn] = useHapticsPref();
  const [encourage] = useEncouragePrefs();
  const [sheet, setSheet] = useState<"signout" | "rating" | "streak" | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const hidden = usePendingHidden();
  const close = useCallback(() => setSheet(null), []);

  const view = useMemo(() => {
    if (!state) return null;
    const me = getProfile(state, state.currentUserId) ?? null;
    const mine = snapFeed(state).filter((p) => p.userId === state.currentUserId && !hidden.has(p.id));
    const best = bestStreak(state);
    return {
      me,
      all: mine,
      photos: mine.slice(0, 9),
      photoCount: mine.length,
      best,
      rooms: getMyRooms(state).length,
      blocked: myBlockedPeople(state).length,
    };
  }, [state, hidden]);

  const me = view?.me ?? null;
  const name = me?.displayName || session?.user.email?.split("@")[0] || tr("common.me");
  const frame = getFrame(me?.frame);
  const email = session?.user.email ?? null;
  const version = Constants.expoConfig?.version ?? "0.1.0";

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: space.page, paddingTop: 10, paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 36 }}
        showsVerticalScrollIndicator={false}
      >
        <Text variant="title" accessibilityRole="header" style={{ marginBottom: 14, marginLeft: 4 }}>
          {tr("common.me")}
        </Text>

        {/* 個人卡 */}
        <PressableScale onPress={() => go("/settings/profile")} scaleTo={0.98} haptic="light" accessibilityLabel={tr("me.editProfile", { name })}>
          <Card style={styles.profile}>
            {view ? (
              <Animated.View entering={FadeIn.duration(dur.base)} style={styles.profileRow}>
                <View>
                  <Avatar profile={me} size={80} />
                  {isPlus && (
                    <View style={[styles.plusDot, { borderColor: c.surface }]}>
                      <Sparkles size={11} color={palette.ink900} strokeWidth={2.8} />
                    </View>
                  )}
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text variant="headline" numberOfLines={1}>
                    {name}
                  </Text>
                  <Text variant="caption" color={me?.bio ? "textMuted" : "textFaint"} numberOfLines={2}>
                    {me?.bio || tr("me.writeALineAboutYourself")}
                  </Text>
                </View>
                <View style={[styles.edit, { backgroundColor: c.primarySoft }]}>
                  <Pencil size={18} color={c.primaryPressed} />
                </View>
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
        </PressableScale>

        {/* 我的數字 */}
        <View style={styles.stats}>
          <Stat
            emoji="🔥"
            value={view?.best.days}
            label={tr("me.bestStreak")}
            unit={tr("common.days")}
            onPress={view?.best.roomId ? () => setSheet("streak") : undefined}
          />
          <Stat emoji="📷" value={view?.photoCount} label={tr("common.photos")} unit={tr("me.photosUnit")} onPress={view?.photoCount ? () => go("/settings/photos") : undefined} />
          <Stat emoji="⛵" value={view?.rooms} label={tr("common.journeys")} unit={tr("me.journeysUnit")} onPress={view ? () => router.navigate("/rooms") : undefined} />
        </View>

        {/* 本週回顧（M4：故事卡，可以分享成限時動態） */}
        <RecapEntry style={{ marginTop: 14 }} />

        {/* 還沒送出（有才出現） */}
        {sync.pending > 0 && (
          <Animated.View entering={FadeInDown.duration(dur.base)} style={{ marginTop: 14 }}>
            <PressableScale
              onPress={() => {
                haptics.light();
                sync.retry();
              }}
              scaleTo={0.98}
              haptic={false}
              accessibilityLabel={tr("me.notSentYetTapTo", { pending: sync.pending })}
              style={[styles.pending, { backgroundColor: c.surface }, shadow("card", c.shadow)]}
            >
              <CloudOff size={20} color={c.textMuted} />
              <View style={{ flex: 1 }}>
                <Text variant="callout" style={{ fontWeight: "700" }}>
                  {tr("me.notSentYet", { pending: sync.pending })}</Text>
                <Text variant="caption" color="textMuted" numberOfLines={1}>
                  {!sync.online ? tr("me.offlineItllSendOnceYoure") : sync.syncing ? tr("me.sending") : tr("me.connectionsShakySoWereHolding")}
                </Text>
              </View>
              <Text variant="callout" style={{ color: c.primary, fontWeight: "800" }}>
                {tr("me.retry")}
              </Text>
            </PressableScale>
          </Animated.View>
        )}

        {/* 我的照片 */}
        <View style={styles.sectionHead}>
          <Text variant="section" color="textMuted">
            {tr("me.myPhotos")}
          </Text>
          {view && view.photoCount > 9 ? (
            <PressableScale onPress={() => go("/settings/photos")} haptic="select" hitSlop={8} style={styles.seeAll} accessibilityLabel={tr("me.seeAllPhotos")}>
              <Text variant="caption" style={{ color: c.primaryPressed, fontWeight: "700" }}>
                {tr("common.seeAll")}
              </Text>
              <ChevronRight size={16} color={c.primaryPressed} />
            </PressableScale>
          ) : null}
        </View>
        {view && view.photos.length === 0 ? (
          <Card style={styles.noPhotos}>
            <Mascot mood="sleepy" size={64} />
            <Text variant="callout" color="textMuted" style={{ flex: 1 }}>
              {tr("me.noPhotosYetTapThe")}
            </Text>
          </Card>
        ) : (
          // 三欄正方格、填滿整個寬度（新的在前）。一列一列排、每格 flex:1＋正方形：
          // 不用 flexWrap＋算出來的寬度（小數點加總超過一點點就會被擠到下一列，Pixel 6 上變成兩欄靠左）
          <View style={styles.grid} testID="me-photo-grid">
            {chunk(view?.photos ?? Array.from({ length: 6 }, () => null), 3).map((row, r) => (
              <View key={r} style={styles.gridRow}>
                {[0, 1, 2].map((col) => {
                  const i = r * 3 + col;
                  const p = row[col];
                  if (p === undefined) return <View key={`e${col}`} style={styles.cell} />;
                  if (p === null) return <Skeleton key={`s${col}`} width="100%" height={undefined} radius={radii.md} style={[styles.cell, { aspectRatio: 1 }]} />;
                  return (
                    <Animated.View key={p.id} style={styles.cell} entering={reduce ? undefined : FadeIn.duration(dur.base).delay(Math.min(i, 5) * 30)}>
                      <PressableScale onPress={() => setViewing(i)} scaleTo={0.96} haptic="light" accessibilityLabel={p.caption || tr("me.myPhotos")} style={[styles.tile, { backgroundColor: c.surfaceMuted }]} testID={`me-photo-${i}`}>
                        <PhotoImage photoRef={p.photo} recyclingKey={p.id} style={StyleSheet.absoluteFill} />
                      </PressableScale>
                    </Animated.View>
                  );
                })}
              </View>
            ))}
          </View>
        )}

        {/* Plus */}
        {isPlus ? (
          <Group>
            <Row icon={Sparkles} iconColor={ICON.ink} title={tr("common.paipaiPlus")} subtitle={until ? tr("me.memberUntilThanksForSupporting", { until }) : tr("me.thanksForSupportingPaipai")} onPress={() => go("/plus")} />
          </Group>
        ) : (
          <PlusCard />
        )}

        <Group title={tr("me.notifications")}>
          <Row icon={Bell} iconColor={ICON.coral} title={tr("me.notificationsKnocks")} value={me ? nudgeSummary(me.nudgeGapSeconds) : undefined} onPress={() => go("/settings/notifications")} />
        </Group>

        <Group title={tr("me.appearance")}>
          <Row
            icon={ImageIcon}
            iconColor={ICON.sun}
            title={tr("common.myPhotoFrame")}
            value={isPlus ? (frame?.name ?? tr("me.none")) : undefined}
            trailing={isPlus ? undefined : <PlusChip />}
            onPress={() => go("/settings/frame")}
          />
          <Row icon={Quote} iconColor={ICON.leaf} title={tr("me.dailyLine")} value={encourage.enabled ? tr("me.on") : tr("common.off")} onPress={() => go("/settings/encourage")} />
          <SwitchRow icon={Vibrate} iconColor={ICON.sea} title={tr("me.haptics")} subtitle={hapticsOn ? tr("me.aGentleBuzzWhenYou") : tr("me.vibrationOff")} on={hapticsOn}
            onChange={(v) => {
              setHapticsOn(v);
              if (v) haptics.light();
            }}
          />
          <Row icon={Globe} iconColor={ICON.sea} title={tr("me.language")} value={langLabel} onPress={() => go("/settings/language")} />
          <Row icon={Clock3} iconColor={ICON.sky} title={tr("me.timeZone")} value={timezoneSummary(me?.timezone)} onPress={() => go("/settings/timezone")} />
        </Group>

        <Group title={tr("me.privacySafety")}>
          <Row icon={Ban} iconColor={ICON.gray} title={tr("me.blockedPeople")} value={view ? (view.blocked ? tr("me.blockedCount", { blocked: view.blocked }) : tr("me.none2")) : undefined} onPress={() => go("/settings/blocked")} />
        </Group>

        <Group title={tr("me.support")}>
          <Row icon={Star} iconColor={ICON.sun} title={tr("me.ratePaipai")} onPress={() => setSheet("rating")} chevron={false} />
          <Row icon={MessageSquareHeart} iconColor={ICON.leaf} title={tr("me.feedbackReportAProblem")} onPress={() => go("/settings/feedback")} />
          <Row icon={Info} iconColor={ICON.gray} title={tr("me.aboutPaipai")} value={tr("me.version", { version })} onPress={() => go("/settings/about")} />
        </Group>

        <Group title={tr("me.account")}>
          <Row icon={KeyRound} iconColor={ICON.sea} title={tr("me.signInMethod")} subtitle={email ?? undefined} onPress={() => go("/settings/account")} />
          <Row icon={LogOut} iconColor={ICON.gray} title={tr("me.signOut")} onPress={() => setSheet("signout")} chevron={false} />
        </Group>

        <Group footer={tr("me.onceDeletedYourDataIs")}>
          <Row title={tr("me.deleteAccount")} tone="center-danger" onPress={() => go("/settings/delete-account")} />
        </Group>

        <Text variant="micro" color="textFaint" align="center" style={{ marginTop: 26 }}>
          {tr("me.paipai", { version })}
        </Text>
      </ScrollView>

      <SignOutSheet open={sheet === "signout"} onClose={close} />
      <RatingSheet open={sheet === "rating"} onClose={close} />
      <StreakSheet roomId={view?.best.roomId ?? null} open={sheet === "streak"} onClose={close} />
      <PhotoViewer posts={view?.all ?? []} index={viewing} onClose={() => setViewing(null)} />
      <UndoBar bottom={TAB_BAR_HEIGHT} />
    </Screen>
  );
}

const Stat = memo(function Stat({ emoji, value, label, unit, onPress }: { emoji: string; value: number | undefined; label: string; unit: string; onPress?: () => void }) {
  useLocale();
  const body = (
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
  if (!onPress) return <View style={{ flex: 1 }}>{body}</View>;
  return (
    <PressableScale onPress={onPress} haptic="select" scaleTo={0.95} accessibilityLabel={`${label} ${value ?? ""} ${unit}`} style={{ flex: 1 }}>
      {body}
    </PressableScale>
  );
});

function PlusChip() {
  return (
    <View style={styles.plusChip}>
      <Sparkles size={11} color={palette.ink900} strokeWidth={2.8} />
      <Text variant="micro" style={{ color: palette.ink900 }}>
        Plus
      </Text>
    </View>
  );
}

/** 未訂閱：黃色漸層卡「拍拍 Plus：更多旅程、我的相框」 */
function PlusCard() {
  const { tr } = useT();
  return (
    <PressableScale onPress={() => go("/plus")} scaleTo={0.98} haptic="light" accessibilityLabel={tr("me.paipaiPlusMoreJourneysSpecial")} style={[styles.plusCard, shadow("card", palette.sun700)]}>
      <LinearGradient colors={["#ffe066", palette.sun400, "#ffb800"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: radii.card }]} />
      <Mascot mood="happy" size={58} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text variant="bodyStrong" style={{ color: palette.ink900 }}>
            {tr("common.paipaiPlus")}
          </Text>
          <Sparkles size={15} color={palette.ink900} />
        </View>
        <Text variant="caption" style={{ color: "rgba(23,35,49,0.75)" }}>
          {tr("me.moreJourneysSpecialThemesMy")}
        </Text>
      </View>
      <View style={styles.plusGo}>
        <ChevronRight size={18} color={palette.ink900} strokeWidth={2.6} />
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  profile: { paddingVertical: 20 },
  profileRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  plusDot: { position: "absolute", right: -2, bottom: -2, width: 26, height: 26, borderRadius: 13, backgroundColor: palette.sun400, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  edit: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  stats: { flexDirection: "row", gap: 10, marginTop: 14 },
  stat: { alignItems: "center", paddingVertical: 14, gap: 2 },
  pending: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: radii.lg, paddingHorizontal: 16, minHeight: 60, paddingVertical: 10 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 26, marginBottom: 10, marginHorizontal: 4 },
  seeAll: { flexDirection: "row", alignItems: "center", gap: 2 },
  grid: { gap: GRID_GAP },
  gridRow: { flexDirection: "row", gap: GRID_GAP },
  cell: { flex: 1, minWidth: 0 },
  tile: { width: "100%", aspectRatio: 1, borderRadius: radii.md, overflow: "hidden" },
  noPhotos: { flexDirection: "row", alignItems: "center", gap: 14 },
  plusChip: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: palette.sun400, paddingHorizontal: 8, height: 20, borderRadius: 10 },
  plusCard: { marginTop: 22, borderRadius: radii.card, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 14 },
  plusGo: { width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(255,255,255,0.55)", alignItems: "center", justifyContent: "center" },
});
