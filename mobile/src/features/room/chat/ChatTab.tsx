/**
 * 聊天段（RN-UX §6.4）：
 * - 倒置 FlashList（最新在下面），輸入列跟著鍵盤（keyboard-controller，UI 執行緒，無跳動）
 * - 泡泡：自己＝主色白字右側；別人＝白底左側＋頭像（同一人連續訊息只顯示一次）；日期分隔「今天」「12/8 週一」
 * - 互動泡泡：「小明 對你的照片按了 🔥」＋小縮圖，點 → PostSheet
 * - 長按訊息（聊天慣例）＝捷徑：Soft 觸感、浮起 1.03、表情列＋回覆／複製／收回／檢舉；點一下訊息也會出現「⋯」（不是唯一入口）
 * - 打 @ 浮出成員選單；進聊天標已讀；上捲載入更早的（每次 50）
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, TextInput, View, type TextInputInstance } from "react-native";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import * as Clipboard from "expo-clipboard";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { ArrowUp, Ellipsis, ImagePlus } from "lucide-react-native";
import { formatClock } from "@paipai/core/dates";
import { getRoomMembers, hiddenUsers, myNotifications, roomMessages } from "@paipai/core/selectors";
import type { ChatMessage, ID, Profile, Room } from "@paipai/core/types";
import { selectState, useActions, useData } from "@/data/store";
import { CommentsSheet, type CommentTarget } from "@/features/social/CommentsSheet";
import { PhotoImage } from "@/features/social/PhotoImage";
import { SafetySheet } from "@/features/social/SafetySheet";
import { haptics } from "@/lib/haptics";
import { savePendingPhoto } from "@/lib/photos";
import { palette, radii, shadow, useTheme } from "@/theme";
import { spring } from "@/theme/motion";
import { Avatar } from "@/ui/Avatar";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { activeMentionQuery, buildTimeline, filterMembers, RECALL_MS, roomInteractions, splitMentions, type Interaction, type TimelineRow } from "./timeline";
import { useT } from "@/i18n";

const PAGE = 50;
const MAX = 2000;
const QUICK = ["❤️", "🔥", "👏", "🙏", "😂", "👍"];

export const ChatTab = memo(function ChatTab({ room, accent, active }: { room: Room; accent: string; active: boolean }) {
  const { tr, locale } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const state = useData(selectState)!;
  const pendingIds = useData((s) => s.sync.pendingIds);
  const actions = useActions();
  const toast = useToast();
  const me = state.currentUserId;
  const hidden = hiddenUsers(state);

  const members = useMemo(() => getRoomMembers(state, room.id), [state, room.id]);
  const people = useMemo(() => members.map((m) => m.profile).filter((p): p is Profile => !!p), [members]);
  const profiles = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const messages = roomMessages(state, room.id);
  const interactions = useMemo(() => roomInteractions(state, room.id, hidden), [state, room.id, hidden]);
  const [limit, setLimit] = useState(PAGE);
  const rows = useMemo(() => {
    const msgs = messages.slice(-limit);
    const since = msgs[0]?.createdAt ?? "";
    const ints = messages.length > limit ? interactions.filter((i) => i.createdAt >= since) : interactions;
    return buildTimeline(msgs, ints).reverse();
  }, [messages, interactions, limit, locale]);

  // 進聊天標已讀
  useEffect(() => {
    if (!active) return;
    const ids = myNotifications(state, room.id)
      .filter((n) => n.kind === "chat" && !n.readAt)
      .map((n) => n.id);
    if (ids.length) actions.markNotificationsRead(ids);
  }, [active, state, room.id, actions]);

  /* ───────── 面板 ───────── */
  const [menu, setMenu] = useState<ChatMessage | null>(null);
  const [selected, setSelected] = useState<ID | null>(null);
  const [comments, setComments] = useState<CommentTarget | null>(null);
  const [report, setReport] = useState<{ userId: ID; name: string; messageId: ID } | null>(null);
  const inputRef = useRef<TextInputInstance>(null);
  const listRef = useRef<FlashListRef<TimelineRow>>(null);
  const [text, setText] = useState("");
  const [caret, setCaret] = useState(0);

  const openInteraction = useCallback((i: Interaction) => {
    const p = i.post;
    setComments({ kind: p.kind, id: p.id, roomId: p.roomId, userId: p.userId, photo: p.photo?.photo ?? null, caption: p.photo?.caption ?? p.excerpt, large: !!p.photo });
  }, []);

  const send = useCallback(
    (content: string, photo: string | null = null) => {
      const r = actions.sendMessage(room.id, content, photo);
      if (!r.ok) {
        haptics.warning();
        toast(r.error);
        return false;
      }
      haptics.light();
      requestAnimationFrame(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }));
      return true;
    },
    [actions, room.id, toast],
  );

  const submit = () => {
    const t = text.trim();
    if (!t) return;
    if (send(t)) setText("");
  };

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.9 }).catch(() => null);
    const a = res && !res.canceled ? res.assets[0] : null;
    if (!a) return;
    try {
      const long = Math.max(a.width, a.height);
      let ctx = ImageManipulator.manipulate(a.uri);
      if (long > 1440) ctx = ctx.resize(a.width >= a.height ? { width: 1440 } : { height: 1440 });
      const img = await (await ctx.renderAsync()).saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
      const ref = await savePendingPhoto(img.uri, room.id);
      send(text.trim(), ref);
      setText("");
    } catch {
      haptics.warning();
      toast(tr("roomChat.thePhotoDidntSendTry"));
    }
  };

  /* ───────── @提及 ───────── */
  const mention = activeMentionQuery(text, caret);
  const suggestions = mention ? filterMembers(people.filter((p) => p.id !== me), mention.query).slice(0, 5) : [];
  const pickMention = (p: Profile) => {
    if (!mention) return;
    const next = `${text.slice(0, mention.start)}@${p.displayName} ${text.slice(caret)}`;
    setText(next);
    setCaret(mention.start + p.displayName.length + 2);
    haptics.select();
  };

  /* ───────── 鍵盤 ───────── */
  const { height: kb } = useReanimatedKeyboardAnimation();
  const padStyle = useAnimatedStyle(() => ({ paddingBottom: Math.max(insets.bottom, -kb.value) }));

  const renderItem = useCallback(
    ({ item }: { item: TimelineRow }) => {
      if (item.kind === "day")
        return (
          <View style={styles.day}>
            <Text variant="micro" color="textMuted" style={[styles.dayPill, { backgroundColor: c.surfaceMuted }]}>
              {item.label}
            </Text>
          </View>
        );
      if (item.kind === "interaction") return <InteractionRow item={item.item} me={me} profiles={profiles} onPress={openInteraction} />;
      const m = item.message;
      return (
        <Bubble
          message={m}
          mine={m.userId === me}
          author={profiles.get(m.userId)}
          first={item.first}
          last={item.last}
          accent={accent}
          people={people}
          pending={pendingIds.has(m.id)}
          selected={selected === m.id}
          onTap={(id) => setSelected((s) => (s === id ? null : id))}
          onMenu={setMenu}
        />
      );
    },
    [c, me, profiles, openInteraction, accent, people, pendingIds, selected],
  );

  return (
    <Animated.View style={[styles.root, { backgroundColor: c.bg }, padStyle]}>
      {rows.length === 0 ? (
        <View style={styles.empty}>
          <Mascot mood="wave" size={110} />
          <Text variant="headline" style={{ marginTop: 12 }}>
            {tr("roomChat.sayHi")}
          </Text>
          <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 4 }}>
            {tr("roomChat.onlyBuddiesInThisRoom")}
          </Text>
        </View>
      ) : (
        <FlashList
          ref={listRef}
          inverted
          data={rows}
          keyExtractor={(r) => r.key}
          getItemType={(r) => (r.kind === "message" ? (r.message.userId === me ? "mine" : "theirs") : r.kind)}
          renderItem={renderItem}
          extraData={selected}
          onEndReached={() => {
            if (messages.length > limit) setLimit((l) => l + PAGE);
          }}
          onEndReachedThreshold={0.4}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 12 }}
          showsVerticalScrollIndicator={false}
        />
      )}

      {room.status === "active" && (
        <View>
      {suggestions.length > 0 && (
          <Animated.View entering={FadeIn.duration(120)} style={[styles.mentions, { backgroundColor: c.surface }, shadow("float", c.shadow)]}>
            {suggestions.map((p) => (
              <PressableScale key={p.id} haptic={false} onPress={() => pickMention(p)} style={styles.mentionRow} accessibilityLabel={tr("roomChat.mention", { displayName: p.displayName })}>
                <Avatar profile={p} size={28} />
                <Text variant="bodyStrong">{p.displayName}</Text>
              </PressableScale>
            ))}
          </Animated.View>
        )}

        <View style={[styles.composer, { backgroundColor: c.surface, borderTopColor: c.line }]}>
          <PressableScale haptic="light" onPress={pickPhoto} hitSlop={6} accessibilityLabel={tr("roomChat.sendAPhoto")} style={styles.iconBtn}>
            <ImagePlus size={24} color={c.textMuted} />
          </PressableScale>
          <TextInput
            ref={inputRef}
            value={text}
            onChangeText={setText}
            onSelectionChange={(e) => setCaret(e.nativeEvent.selection.end)}
            placeholder={tr("roomChat.saySomethingToMentionA")}
            placeholderTextColor={c.textFaint}
            selectionColor={accent}
            cursorColor={accent}
            multiline
            maxLength={MAX}
            style={[styles.input, { color: c.text, backgroundColor: c.surfaceMuted }]}
            accessibilityLabel={tr("roomChat.typeAMessage")}
          />
          <PressableScale
            haptic={false}
            onPress={submit}
            disabled={!text.trim()}
            accessibilityLabel={tr("common.send")}
            style={[styles.send, { backgroundColor: text.trim() ? accent : c.surfaceMuted }]}
          >
            <ArrowUp size={22} color={text.trim() ? "#fff" : c.textFaint} strokeWidth={2.8} />
          </PressableScale>
        </View>
        </View>
      )}

      <MessageMenu
        message={menu}
        mine={menu?.userId === me}
        name={menu ? (profiles.get(menu.userId)?.displayName ?? tr("common.members")) : ""}
        onClose={() => setMenu(null)}
        onReact={(emoji) => {
          const m = menu;
          setMenu(null);
          if (!m) return;
          const who = profiles.get(m.userId)?.displayName;
          send(m.userId !== me && who ? `@${who} ${emoji}` : emoji);
        }}
        onReply={() => {
          const m = menu;
          setMenu(null);
          const who = m ? profiles.get(m.userId)?.displayName : null;
          if (who && m?.userId !== me) setText((t) => `@${who} ${t}`);
          setTimeout(() => inputRef.current?.focus(), 250);
        }}
        onCopy={async () => {
          const m = menu;
          setMenu(null);
          if (!m) return;
          await Clipboard.setStringAsync(m.content).catch(() => undefined);
          toast(tr("roomChat.copied"));
        }}
        onRecall={() => {
          const m = menu;
          setMenu(null);
          if (!m) return;
          const r = actions.deleteMessage(m.id);
          if (!r.ok) {
            haptics.warning();
            toast(r.error);
            return;
          }
          haptics.light();
          toast(tr("roomChat.unsent"));
        }}
        onReport={() => {
          const m = menu;
          setMenu(null);
          if (m) setReport({ userId: m.userId, name: profiles.get(m.userId)?.displayName ?? tr("common.members"), messageId: m.id });
        }}
      />
      <CommentsSheet target={comments} onClose={() => setComments(null)} />
      {report && <SafetySheet open={!!report} onClose={() => setReport(null)} userId={report.userId} name={report.name} target={{ roomId: room.id, moderate: { kind: "message", id: report.messageId } }} />}
    </Animated.View>
  );
});

/* ───────── 泡泡 ───────── */

const Bubble = memo(function Bubble({
  message: m,
  mine,
  author,
  first,
  last,
  accent,
  people,
  pending,
  selected,
  onTap,
  onMenu,
}: {
  message: ChatMessage;
  mine: boolean;
  author: Profile | undefined;
  first: boolean;
  last: boolean;
  accent: string;
  people: Profile[];
  pending: boolean;
  selected: boolean;
  onTap: (id: ID) => void;
  onMenu: (m: ChatMessage) => void;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const lift = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: lift.value }] }));

  const openMenu = useCallback(() => {
    haptics.light();
    if (!reduce) {
      lift.value = withSpring(1.03, spring.snappy);
      setTimeout(() => (lift.value = withSpring(1, spring.gentle)), 320);
    }
    onMenu(m);
  }, [lift, m, onMenu, reduce]);
  const tap = useCallback(() => onTap(m.id), [m.id, onTap]);

  const gesture = useMemo(
    () =>
      Gesture.Exclusive(
        Gesture.LongPress()
          .minDuration(380)
          .onStart(() => {
            "worklet";
            scheduleOnRN(openMenu);
          }),
        Gesture.Tap().onEnd((_e, ok) => {
          "worklet";
          if (ok) scheduleOnRN(tap);
        }),
      ),
    [openMenu, tap],
  );

  const parts = splitMentions(m.content, people);
  const fg = mine ? "#fff" : c.text;
  return (
    <View style={[styles.msgRow, mine ? styles.mineRow : null, { marginTop: first ? 10 : 2 }]}>
      {!mine && <View style={styles.avatarSlot}>{last && <Avatar profile={author} size={30} />}</View>}
      <View style={{ maxWidth: "78%", alignItems: mine ? "flex-end" : "flex-start" }}>
        {!mine && first && (
          <Text variant="micro" color="textMuted" style={{ marginLeft: 10, marginBottom: 2 }}>
            {author?.displayName ?? tr("common.members")}
          </Text>
        )}
        <GestureDetector gesture={gesture}>
          <Animated.View
            accessible
            accessibilityRole="text"
            accessibilityLabel={tr("roomChat.messageA11y", { v: mine ? tr("common.me") : (author?.displayName ?? tr("common.members")), v2: m.content || tr("common.photos"), clock: formatClock(m.createdAt) })}
            accessibilityActions={[{ name: "menu", label: tr("roomChat.moreActions") }]}
            onAccessibilityAction={() => onMenu(m)}
            style={[
              styles.bubble,
              { backgroundColor: mine ? accent : c.surface, opacity: pending ? 0.7 : 1 },
              mine ? { borderBottomRightRadius: last ? 6 : 20 } : { borderBottomLeftRadius: last ? 6 : 20 },
              !mine && shadow("press", c.shadow),
              style,
            ]}
          >
            {m.photo && <PhotoImage photoRef={m.photo} recyclingKey={m.id} style={[styles.msgPhoto, !m.content && { marginBottom: 0 }]} />}
            {!!m.content && (
              <Text variant="body" style={{ color: fg }}>
                {parts.map((p, i) =>
                  p.kind === "mention" ? (
                    <Text key={i} variant="body" style={{ color: mine ? "#fff" : accent, fontWeight: "800" }}>
                      {p.text}
                    </Text>
                  ) : (
                    p.text
                  ),
                )}
              </Text>
            )}
          </Animated.View>
        </GestureDetector>
        {/* 時間：每一組（同一人 3 分鐘內）最後一則下面都顯示（像 LINE）；其他則點一下才出現 */}
        {(selected || pending || last) && (
          <Animated.View entering={selected ? FadeIn.duration(120) : undefined} style={[styles.meta, mine && { flexDirection: "row-reverse" }]}>
            <Text variant="micro" color="textFaint" style={{ fontWeight: "500" }}>
              {pending ? tr("roomChat.notSentYet") : formatClock(m.createdAt)}
            </Text>
            {selected && (
              <PressableScale haptic="select" hitSlop={10} onPress={() => onMenu(m)} accessibilityLabel={tr("roomChat.moreActions")}>
                <Ellipsis size={16} color={c.textMuted} />
              </PressableScale>
            )}
          </Animated.View>
        )}
      </View>
    </View>
  );
});

const InteractionRow = memo(function InteractionRow({
  item,
  me,
  profiles,
  onPress,
}: {
  item: Interaction;
  me: ID;
  profiles: Map<ID, Profile>;
  onPress: (i: Interaction) => void;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const mine = item.post.userId === me;
  const owner = profiles.get(item.post.userId)?.displayName ?? tr("common.members");
  const nameOf = (id: ID) => (id === me ? tr("roomChat.meName") : (profiles.get(id)?.displayName ?? tr("common.members")));
  const line =
    item.type === "react"
      ? tr(mine ? "roomChat.reactedToYourPhoto" : "roomChat.reactedToPhoto", {
          names: item.reactors.map((r) => nameOf(r.userId)).slice(0, 3).join(tr("common.listSeparator")),
          more: item.reactors.length > 3 ? tr("roomChat.andOthers", { count: item.reactors.length }) : "",
          owner,
          emoji: [...new Set(item.reactors.map((r) => r.emoji))].slice(0, 3).join(""),
        })
      : tr(mine ? "roomChat.repliedToYourPhoto" : "roomChat.repliedToPhoto", { name: nameOf(item.userId), owner, content: item.content });
  return (
    <PressableScale haptic="light" scaleTo={0.98} onPress={() => onPress(item)} style={styles.interaction} accessibilityLabel={line}>
      <View style={[styles.interPill, { backgroundColor: c.surfaceMuted }]}>
        {item.post.photo && <PhotoImage photoRef={item.post.photo.photo} recyclingKey={item.post.id} style={styles.interThumb} />}
        <Text variant="caption" color="textMuted" numberOfLines={2} style={{ flexShrink: 1 }}>
          {line}
        </Text>
      </View>
    </PressableScale>
  );
});

/* ───────── 長按選單 ───────── */

function MessageMenu({
  message,
  mine,
  name,
  onClose,
  onReact,
  onReply,
  onCopy,
  onRecall,
  onReport,
}: {
  message: ChatMessage | null;
  mine: boolean;
  name: string;
  onClose: () => void;
  onReact: (e: string) => void;
  onReply: () => void;
  onCopy: () => void;
  onRecall: () => void;
  onReport: () => void;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const [last, setLast] = useState(message);
  if (message && message !== last) setLast(message);
  const m = message ?? last;
  const canRecall = !!m && mine && Date.now() - new Date(m.createdAt).getTime() < RECALL_MS;
  const Row = ({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) => (
    <PressableScale haptic="light" scaleTo={0.98} onPress={onPress} style={[styles.menuRow, { backgroundColor: c.surfaceMuted }]} accessibilityLabel={label}>
      <Text variant="bodyStrong" style={{ color: danger ? c.danger : c.text }}>
        {label}
      </Text>
    </PressableScale>
  );
  return (
    <Sheet open={!!message} onClose={onClose}>
      {m && (
        <>
          <View style={[styles.preview, { backgroundColor: c.surfaceMuted }]}>
            <Text variant="micro" color="textMuted">
              {mine ? tr("common.me") : name} · {formatClock(m.createdAt)}
            </Text>
            <Text variant="body" numberOfLines={4} style={{ marginTop: 2 }}>
              {m.content || tr("roomChat.photo")}
            </Text>
          </View>
          <View style={styles.emojis}>
            {QUICK.map((e) => (
              <PressableScale key={e} haptic="light" scaleTo={0.85} onPress={() => onReact(e)} style={[styles.emoji, { backgroundColor: c.surfaceMuted }]} accessibilityLabel={tr("roomChat.reply", { e })}>
                <Text style={{ fontSize: 24 }}>{e}</Text>
              </PressableScale>
            ))}
          </View>
          <View style={{ gap: 8 }}>
            {!mine && <Row label={tr("roomChat.replyTo", { name })} onPress={onReply} />}
            {!!m.content && <Row label={tr("roomChat.copy")} onPress={onCopy} />}
            {canRecall && <Row label={tr("roomChat.unsend")} onPress={onRecall} danger />}
            {!mine && <Row label={tr("roomChat.report")} onPress={onReport} danger />}
          </View>
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 },
  day: { alignItems: "center", marginVertical: 12 },
  dayPill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: radii.pill, overflow: "hidden" },
  msgRow: { flexDirection: "row", alignItems: "flex-end", gap: 6 },
  mineRow: { justifyContent: "flex-end" },
  avatarSlot: { width: 30 },
  bubble: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9 },
  msgPhoto: { width: 200, height: 200, borderRadius: 14, marginBottom: 6, marginTop: 2 },
  meta: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 3, paddingHorizontal: 6 },
  interaction: { alignItems: "center", marginVertical: 8 },
  interPill: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6, paddingLeft: 6, paddingRight: 12, borderRadius: radii.lg, maxWidth: "88%" },
  interThumb: { width: 32, height: 32, borderRadius: 8 },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 10, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  iconBtn: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  input: { flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 22, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11, fontSize: 16 },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  mentions: { position: "absolute", left: 12, right: 12, bottom: "100%", marginBottom: 6, borderRadius: radii.lg, paddingVertical: 6 },
  mentionRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, height: 44 },
  menuRow: { minHeight: 50, borderRadius: radii.lg, paddingHorizontal: 16, justifyContent: "center" },
  preview: { padding: 12, borderRadius: radii.lg },
  emojis: { flexDirection: "row", justifyContent: "space-between", marginVertical: 14 },
  emoji: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
});
