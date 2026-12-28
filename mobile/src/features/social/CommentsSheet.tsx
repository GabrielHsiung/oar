/**
 * 回覆面板 PostSheet（RN-UX §5.6）：50%／90% 兩段高度。
 * 上：小圖＋作者＋字幕；中：留言列表（自己的有「⋯」刪除，別人的「⋯」檢舉／封鎖）；
 * 下：輸入框貼著鍵盤（BottomSheetFooter＋BottomSheetTextInput）「回覆小晴…」＋送出。
 * 送出：樂觀插入（core actions）、清空、捲到底、Light 觸感。最多 300 字。
 * 一個畫面只放一個（feed／限時動態各一）：用 target 打開，null 關閉。
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from "react";
import {
  FlatList,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import Animated, {
  FadeIn,
  LinearTransition,
  useReducedMotion, runOnJS } from "react-native-reanimated";
import { ArrowUp, Ellipsis } from "lucide-react-native";
import { commentsOf, getProfile, reactionsOf } from "@paipai/core/selectors";
import { reactorNames } from "@/features/feed/useFeedItems";
import { ReactionBar } from "./ReactionBar";
import { ReactionPickerSheet } from "./ReactionPickerSheet";
import { ReactorsSheet } from "./ReactorsSheet";
import { ZoomThumb } from "./PhotoLightbox";
import { PostStoryShare, type StoryShareTarget } from "@/features/share/PostStoryShare";
import { ChevronLeft, ChevronRight, Send } from "lucide-react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import type { ID, PostComment, PostKind, Profile } from "@paipai/core/types";
import { haptics } from "@/lib/haptics";
import { palette, radii, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { Avatar } from "@/ui/Avatar";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Sheet } from "@/ui/Sheet";
import { SheetBase } from "@/ui/SheetBase";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { Button } from "@/ui/Button";
import { useSocialStore } from "./bridge";
import { PhotoImage } from "./PhotoImage";
import { SafetySheet } from "./SafetySheet";
import { postTime } from "./time";
import { useT } from "@/i18n";

export interface CommentTarget {
  kind: PostKind;
  id: ID;
  roomId: ID;
  /** 貼文作者 */
  userId: ID;
  photo: string | null;
  caption: string;
  /** 大圖模式（照片牆點進來）：照片放大在最上面、可以捲，下面是表情和留言 */
  large?: boolean;
  /** 同一串照片（照片牆、照片列）：大圖模式可以左右滑看上一張／下一張 */
  siblings?: CommentTarget[];
}

const MAX = 300;
const NONE: PostComment[] = [];

export const CommentsSheet = memo(function CommentsSheet({
  target,
  onClose,
}: {
  target: CommentTarget | null;
  onClose: () => void;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const { height: winH } = useWindowDimensions();
  const toast = useToast();
  const { state, actions } = useSocialStore();
  const listRef = useRef<{
    scrollToEnd: (o?: { animated?: boolean }) => void;
    scrollToOffset?: (o: { offset: number; animated?: boolean }) => void;
  } | null>(null);
  // 關閉動畫期間還要畫得出內容：記住最後一個 target
  const [shown, setShown] = useState<CommentTarget | null>(target);
  const [menu, setMenu] = useState<PostComment | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<PostComment | null>(null);

  useEffect(() => {
    if (target) setShown(target);
  }, [target]);

  // 左右滑換上一篇／下一篇（大圖模式＋有 siblings）
  const sibs = shown?.siblings ?? null;
  const idx = sibs && shown ? sibs.findIndex((x) => x.id === shown.id) : -1;
  const go = useCallback(
    (dir: 1 | -1) => {
      if (!sibs || idx < 0) return;
      const next = sibs[idx + dir];
      if (!next) {
        haptics.warning();
        return;
      }
      haptics.select();
      setShown({ ...next, large: true, siblings: sibs });
      listRef.current?.scrollToOffset?.({ offset: 0, animated: false });
    },
    [sibs, idx],
  );
  const swipe = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-18, 18])
        .failOffsetY([-14, 14])
        .onEnd((e) => {
          if (e.translationX < -50 || e.velocityX < -600) runOnJS(go)(1);
          else if (e.translationX > 50 || e.velocityX > 600) runOnJS(go)(-1);
        }),
    [go],
  );

  const comments =
    state && shown ? commentsOf(state, shown.kind, shown.id) : NONE;
  const author = state && shown ? getProfile(state, shown.userId) : undefined;
  const me = state?.currentUserId ?? "";
  const name = author?.displayName ?? tr("common.members");
  const profiles = useMemo(
    () => new Map((state?.profiles ?? []).map((p) => [p.id, p])),
    [state?.profiles]
  );
  // 照片的表情回應（從聊天室的動態點進來時，也要看得到誰按了什麼，不只留言）
  const reactions =
    state && shown ? reactionsOf(state, shown.kind, shown.id) : [];
  const names = reactions.length ? reactorNames(reactions, profiles, me) : "";
  const [picker, setPicker] = useState(false);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  // 做成限時動態圖：時間和日期從那筆紀錄／心得找
  const [story, setStory] = useState<StoryShareTarget | null>(null);
  const openStory = () => {
    if (!shown?.photo || !state) return;
    const rec = shown.kind === "record" ? state.records.find((x) => x.id === shown.id) : undefined;
    const jr = shown.kind === "journal" ? state.journalEntries.find((x) => x.id === shown.id) : undefined;
    const createdAt = rec?.createdAt ?? jr?.createdAt ?? new Date().toISOString();
    const date = rec?.recordDate ?? jr?.entryDate ?? createdAt.slice(0, 10);
    setStory({ photo: shown.photo, userId: shown.userId, roomId: shown.roomId, caption: shown.caption, createdAt, date });
  };
  const [who, setWho] = useState(false);
  const react = useCallback(
    (emoji: string) => {
      if (!shown) return;
      const r = actions.react(shown.roomId, shown.kind, shown.id, emoji);
      if (!r.ok) {
        haptics.warning();
        toast(r.error);
      }
    },
    [actions, shown, toast]
  );

  const send = useCallback(
    (text: string): boolean => {
      const t = text.trim();
      if (!t || !shown) return false;
      const r = actions.addComment(
        shown.roomId,
        shown.kind,
        shown.id,
        t.slice(0, MAX)
      );
      if (!r.ok) {
        haptics.warning();
        toast(r.error);
        return false;
      }
      haptics.light();
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
      return true;
    },
    [actions, shown, toast]
  );
  const sendRef = useRef(send);
  sendRef.current = send;

  const placeholder =
    shown && shown.userId !== me
      ? tr("social.replyTo", { name })
      : tr("social.saySomething");

  const removeComment = (cm: PostComment) => {
    const r = actions.deleteComment(cm.id);
    if (!r.ok) toast(r.error);
    else toast(tr("social.commentDeleted"));
    setConfirmDelete(null);
  };

  const menuAuthor = menu ? profiles.get(menu.userId) : undefined;

  return (
    <>
      <SheetBase
        open={!!target}
        onClose={onClose}
        height={Math.round(winH * (shown?.large ? 0.92 : 0.78))}
        dragArea="handle"
        testID="comments-sheet"
        header={
          shown && !shown.large ? (
            <View
              style={{
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: c.line,
              }}
            >
              <View style={styles.head}>
                {shown.photo && <ZoomThumb photoRef={shown.photo} tone={author?.avatarTone} style={styles.thumb} testID="comments-thumb" />}
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {shown.userId === me ? tr("common.me") : name}
                  </Text>
                  {!!shown.caption && (
                    <Text variant="caption" color="textMuted" numberOfLines={2}>
                      {shown.caption}
                    </Text>
                  )}
                </View>
              </View>
              <View style={styles.reactions}>
                <ReactionBar
                  reactions={reactions}
                  names={names}
                  replies={comments.length}
                  onReact={react}
                  onMore={() => setPicker(true)}
                  onReply={() => inputRef.current?.focus()}
                  onWho={() => setWho(true)}
                />
              </View>
            </View>
          ) : undefined
        }
        footer={
          <Composer
            inputRef={inputRef}
            placeholder={placeholder}
            onSend={(t) => sendRef.current(t)}
          />
        }
      >
        <FlatList
          ref={listRef as never}
          data={comments}
          keyExtractor={(x: PostComment) => x.id}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: 16,
          }}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            shown?.large ? (
              <View style={{ marginBottom: 8 }}>
                {shown.photo && (
                  <GestureDetector gesture={swipe}>
                  <Animated.View key={shown.id} entering={FadeIn.duration(160)}>
                    <ZoomThumb photoRef={shown.photo} tone={author?.avatarTone} style={styles.bigPhoto} testID="comments-big-photo" />
                    {sibs && sibs.length > 1 && idx >= 0 && (
                      <>
                        <View style={styles.counter} pointerEvents="none">
                          <Text variant="micro" style={{ color: palette.white, fontWeight: "700" }}>
                            {idx + 1} / {sibs.length}
                          </Text>
                        </View>
                        {idx > 0 && (
                          <PressableScale haptic={false} onPress={() => go(-1)} hitSlop={8} style={[styles.navBtn, { left: 10 }]} accessibilityLabel={tr("social.prevPhoto")} testID="comments-prev">
                            <ChevronLeft size={22} color={palette.ink900} />
                          </PressableScale>
                        )}
                        {idx < sibs.length - 1 && (
                          <PressableScale haptic={false} onPress={() => go(1)} hitSlop={8} style={[styles.navBtn, { right: 10 }]} accessibilityLabel={tr("social.nextPhoto")} testID="comments-next">
                            <ChevronRight size={22} color={palette.ink900} />
                          </PressableScale>
                        )}
                      </>
                    )}
                    <PressableScale haptic="light" scaleTo={0.9} onPress={openStory} style={styles.storyBtn} accessibilityLabel={tr("share.storyButton")} testID="comments-story">
                      <Send size={21} color={palette.ink900} />
                    </PressableScale>
                  </Animated.View>
                  </GestureDetector>
                )}
                <View style={styles.bigHead}>
                  <Avatar profile={author} size={28} />
                  <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
                    {shown.userId === me ? tr("common.me") : name}
                  </Text>
                </View>
                {!!shown.caption && shown.caption !== "📷" && (
                  <Text variant="body" style={{ marginTop: 6 }}>
                    {shown.caption}
                  </Text>
                )}
                <View style={{ marginTop: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line, paddingBottom: 6 }}>
                  <ReactionBar reactions={reactions} names={names} replies={comments.length} onReact={react} onMore={() => setPicker(true)} onReply={() => inputRef.current?.focus()} onWho={() => setWho(true)} />
                </View>
                <Text variant="caption" color="textMuted" style={{ marginTop: 14, fontWeight: "700" }}>
                  {comments.length ? tr("social.commentsCount", { n: comments.length }) : tr("social.noCommentsYetSaySomething")}
                </Text>
              </View>
            ) : undefined
          }
          ListEmptyComponent={shown?.large ? undefined : 
            <View style={styles.empty}>
              <Mascot mood="wave" size={72} />
              <Text
                variant="callout"
                color="textMuted"
                align="center"
                style={{ marginTop: 8 }}
              >
                {tr("social.noCommentsYetSaySomething")}
              </Text>
            </View>
          }
          renderItem={({ item }: { item: PostComment }) => (
            <CommentRow
              comment={item}
              profile={profiles.get(item.userId)}
              mine={item.userId === me}
              onMore={(cm) =>
                cm.userId === me ? setConfirmDelete(cm) : setMenu(cm)
              }
            />
          )}
        />
      </SheetBase>

      {/* 自己的留言：刪除確認 */}
      <Sheet open={!!confirmDelete} onClose={() => setConfirmDelete(null)}>
        <Text variant="headline" style={{ marginTop: 4 }}>
          {tr("social.deleteThisComment")}
        </Text>
        <Text variant="callout" color="textMuted" style={{ marginTop: 6 }}>
          {tr("social.onceDeletedNobodyCanSee")}
        </Text>
        <View style={styles.twoButtons}>
          <Button
            title={tr("common.neverMind")}
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => setConfirmDelete(null)}
          />
          <Button
            title={tr("common.delete")}
            variant="danger"
            style={{ flex: 1 }}
            onPress={() => confirmDelete && removeComment(confirmDelete)}
          />
        </View>
      </Sheet>

      <ReactionPickerSheet
        open={picker}
        onClose={() => setPicker(false)}
        mine={reactions.find((r) => r.mine)?.emoji ?? null}
        onPick={(e) => react(e)}
      />
      <ReactorsSheet
        reactions={who && reactions.length ? reactions : null}
        profiles={profiles}
        myId={me}
        onClose={() => setWho(false)}
      />

      {/* 別人的留言「⋯」：檢舉／封鎖（自己的「⋯」直接是上面的刪除確認） */}
      {menu && menu.userId !== me ? (
        <SafetySheet
          open
          onClose={() => setMenu(null)}
          userId={menu.userId}
          name={menuAuthor?.displayName ?? tr("common.members")}
          target={{
            kind: "comment",
            id: menu.id,
            roomId: menu.roomId,
            moderate: { kind: "comment", id: menu.id },
          }}
        />
      ) : null}
    </>
  );
});

const CommentRow = memo(function CommentRow({
  comment,
  profile,
  mine,
  onMore,
}: {
  comment: PostComment;
  profile: Profile | undefined;
  mine: boolean;
  onMore: (c: PostComment) => void;
}) {
  const { tr } = useT();
  const reduce = useReducedMotion();
  return (
    <Animated.View
      entering={reduce ? undefined : FadeIn.duration(dur.fast)}
      layout={reduce ? undefined : LinearTransition.duration(dur.base)}
      style={styles.comment}
    >
      <Avatar profile={profile} size={34} />
      <View style={{ flex: 1 }}>
        <View style={styles.commentHead}>
          <Text
            variant="caption"
            style={{ fontWeight: "700" }}
            numberOfLines={1}
          >
            {mine
              ? tr("common.me")
              : profile?.displayName ?? tr("common.members")}
          </Text>
          <Text variant="micro" color="textFaint" style={{ fontWeight: "500" }}>
            {postTime(comment.createdAt)}
          </Text>
        </View>
        <Text variant="callout" selectable>
          {comment.content}
        </Text>
      </View>
      <PressableScale
        haptic="light"
        hitSlop={10}
        onPress={() => onMore(comment)}
        accessibilityLabel={
          mine ? tr("social.deleteComment") : tr("common.reportOrBlock")
        }
        style={styles.more}
      >
        <Ellipsis size={18} color={palette.ink300} />
      </PressableScale>
    </Animated.View>
  );
});

/** 輸入列：自己管文字狀態（打字不會讓整個面板重繪） */
function Composer({
  placeholder,
  onSend,
  inputRef,
}: {
  inputRef?: RefObject<ComponentRef<typeof TextInput> | null>;
  placeholder: string;
  onSend: (t: string) => boolean;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const [text, setText] = useState("");
  const can = text.trim().length > 0;
  return (
    <View
      style={[
        styles.composer,
        { backgroundColor: c.surface, borderTopColor: c.line },
      ]}
    >
      <View style={[styles.inputBox, { backgroundColor: c.surfaceMuted }]}>
        <TextInput
          ref={inputRef}
          testID="comments-input"
          value={text}
          onChangeText={(t) => setText(t.slice(0, MAX))}
          placeholder={placeholder}
          placeholderTextColor={c.textFaint}
          selectionColor={c.primary}
          multiline
          maxLength={MAX}
          style={[styles.input, { color: c.text }]}
        />
        {text.length > MAX - 40 && (
          <Text
            variant="micro"
            color="textFaint"
            tabular
            style={{ alignSelf: "flex-end", marginBottom: 12 }}
          >
            {MAX - text.length}
          </Text>
        )}
      </View>
      <PressableScale
        haptic={false}
        disabled={!can}
        onPress={() => {
          if (onSend(text)) setText("");
        }}
        accessibilityLabel={tr("common.send")}
        testID="comments-send"
        style={[styles.sendBtn, { backgroundColor: can ? c.primary : c.line }]}
      >
        <ArrowUp size={20} strokeWidth={2.8} color={palette.white} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  bigPhoto: { width: "100%", aspectRatio: 1, borderRadius: 16 },
  counter: { position: "absolute", top: 10, alignSelf: "center", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: "rgba(0,0,0,0.45)" },
  navBtn: { position: "absolute", top: "50%", marginTop: -20, width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.85)" },
  storyBtn: { position: "absolute", right: 12, bottom: 12, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.92)" },
  bigHead: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12 },
  reactions: { paddingHorizontal: 16, paddingBottom: 6 },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  thumb: { width: 48, height: 48, borderRadius: 10 },
  empty: { alignItems: "center", paddingTop: 28 },
  comment: { flexDirection: "row", gap: 10, paddingVertical: 9 },
  commentHead: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    marginBottom: 1,
  },
  more: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  inputBox: {
    flex: 1,
    flexDirection: "row",
    borderRadius: 22,
    paddingLeft: 16,
    paddingRight: 10,
    minHeight: 44,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingTop: 11,
    paddingBottom: 11,
    maxHeight: 120,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  twoButtons: { flexDirection: "row", gap: 10, marginTop: 18 },
});
