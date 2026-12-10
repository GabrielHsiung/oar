/**
 * 回覆面板 PostSheet（RN-UX §5.6）：50%／90% 兩段高度。
 * 上：小圖＋作者＋字幕；中：留言列表（自己的有「⋯」刪除，別人的「⋯」檢舉／封鎖）；
 * 下：輸入框貼著鍵盤（BottomSheetFooter＋BottomSheetTextInput）「回覆小晴…」＋送出。
 * 送出：樂觀插入（core actions）、清空、捲到底、Light 觸感。最多 300 字。
 * 一個畫面只放一個（feed／限時動態各一）：用 target 打開，null 關閉。
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, StyleSheet, View } from "react-native";
import Animated, { FadeIn, LinearTransition, useReducedMotion } from "react-native-reanimated";
import {
  BottomSheetBackdrop,
  BottomSheetFlatList,
  BottomSheetFooter,
  BottomSheetModal,
  BottomSheetTextInput,
  type BottomSheetBackdropProps,
  type BottomSheetFooterProps,
} from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowUp, Ellipsis } from "lucide-react-native";
import { commentsOf, getProfile } from "@paipai/core/selectors";
import type { ID, PostComment, PostKind, Profile } from "@paipai/core/types";
import { haptics } from "@/lib/haptics";
import { palette, radii, useTheme } from "@/theme";
import { dur, spring } from "@/theme/motion";
import { Avatar } from "@/ui/Avatar";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Sheet } from "@/ui/Sheet";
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
}

const MAX = 300;
const NONE: PostComment[] = [];

export const CommentsSheet = memo(function CommentsSheet({ target, onClose }: { target: CommentTarget | null; onClose: () => void }) {
  const { tr } = useT();
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { state, actions } = useSocialStore();
  const ref = useRef<BottomSheetModal>(null);
  const listRef = useRef<{ scrollToEnd: (o?: { animated?: boolean }) => void } | null>(null);
  // 關閉動畫期間還要畫得出內容：記住最後一個 target
  const [shown, setShown] = useState<CommentTarget | null>(target);
  const [menu, setMenu] = useState<PostComment | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<PostComment | null>(null);

  useEffect(() => {
    if (target) {
      setShown(target);
      ref.current?.present();
    } else ref.current?.dismiss();
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [target, onClose]);

  const comments = state && shown ? commentsOf(state, shown.kind, shown.id) : NONE;
  const author = state && shown ? getProfile(state, shown.userId) : undefined;
  const me = state?.currentUserId ?? "";
  const name = author?.displayName ?? tr("common.members");
  const profiles = useMemo(() => new Map((state?.profiles ?? []).map((p) => [p.id, p])), [state?.profiles]);

  const send = useCallback(
    (text: string): boolean => {
      const t = text.trim();
      if (!t || !shown) return false;
      const r = actions.addComment(shown.roomId, shown.kind, shown.id, t.slice(0, MAX));
      if (!r.ok) {
        haptics.warning();
        toast(r.error);
        return false;
      }
      haptics.light();
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
      return true;
    },
    [actions, shown, toast],
  );
  const sendRef = useRef(send);
  sendRef.current = send;

  const placeholder = shown && shown.userId !== me ? tr("social.replyTo", { name }) : tr("social.saySomething");
  const footer = useCallback(
    (p: BottomSheetFooterProps) => (
      <BottomSheetFooter {...p} bottomInset={0}>
        <Composer placeholder={placeholder} onSend={(t) => sendRef.current(t)} bottomPad={Math.max(insets.bottom, 10)} />
      </BottomSheetFooter>
    ),
    [placeholder, insets.bottom],
  );

  const backdrop = useCallback(
    (p: BottomSheetBackdropProps) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} opacity={1} style={[p.style, { backgroundColor: "rgba(10,30,60,0.35)" }]} />,
    [],
  );

  const removeComment = (cm: PostComment) => {
    const r = actions.deleteComment(cm.id);
    if (!r.ok) toast(r.error);
    else toast(tr("social.commentDeleted"));
    setConfirmDelete(null);
  };

  const menuAuthor = menu ? profiles.get(menu.userId) : undefined;

  return (
    <>
      <BottomSheetModal
        ref={ref}
        snapPoints={["50%", "90%"]}
        enableDynamicSizing={false}
        onDismiss={onClose}
        enablePanDownToClose
        keyboardBehavior="extend"
        keyboardBlurBehavior="restore"
        android_keyboardInputMode="adjustResize"
        backdropComponent={backdrop}
        footerComponent={footer}
        animationConfigs={reduce ? undefined : spring.gentle}
        backgroundStyle={{ backgroundColor: c.surface, borderRadius: radii.xl }}
        handleIndicatorStyle={{ backgroundColor: c.line, width: 40, height: 5 }}
      >
        {shown && (
          <View style={[styles.head, { borderBottomColor: c.line }]}>
            {shown.photo && <PhotoImage photoRef={shown.photo} tone={author?.avatarTone} style={styles.thumb} />}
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
        )}
        <BottomSheetFlatList
          ref={listRef as never}
          data={comments}
          keyExtractor={(x: PostComment) => x.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 96 + insets.bottom }}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View style={styles.empty}>
              <Mascot mood="wave" size={72} />
              <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 8 }}>
                {tr("social.noCommentsYetSaySomething")}
              </Text>
            </View>
          }
          renderItem={({ item }: { item: PostComment }) => (
            <CommentRow comment={item} profile={profiles.get(item.userId)} mine={item.userId === me} onMore={(cm) => (cm.userId === me ? setConfirmDelete(cm) : setMenu(cm))} />
          )}
        />
      </BottomSheetModal>

      {/* 自己的留言：刪除確認 */}
      <Sheet open={!!confirmDelete} onClose={() => setConfirmDelete(null)}>
        <Text variant="headline" style={{ marginTop: 4 }}>
          {tr("social.deleteThisComment")}
        </Text>
        <Text variant="callout" color="textMuted" style={{ marginTop: 6 }}>
          {tr("social.onceDeletedNobodyCanSee")}
        </Text>
        <View style={styles.twoButtons}>
          <Button title={tr("common.neverMind")} variant="secondary" style={{ flex: 1 }} onPress={() => setConfirmDelete(null)} />
          <Button title={tr("common.delete")} variant="danger" style={{ flex: 1 }} onPress={() => confirmDelete && removeComment(confirmDelete)} />
        </View>
      </Sheet>

      {/* 別人的留言「⋯」：檢舉／封鎖（自己的「⋯」直接是上面的刪除確認） */}
      {menu && menu.userId !== me ? (
        <SafetySheet
          open
          onClose={() => setMenu(null)}
          userId={menu.userId}
          name={menuAuthor?.displayName ?? tr("common.members")}
          target={{ kind: "comment", id: menu.id, roomId: menu.roomId }}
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
    <Animated.View entering={reduce ? undefined : FadeIn.duration(dur.fast)} layout={reduce ? undefined : LinearTransition.duration(dur.base)} style={styles.comment}>
      <Avatar profile={profile} size={34} />
      <View style={{ flex: 1 }}>
        <View style={styles.commentHead}>
          <Text variant="caption" style={{ fontWeight: "700" }} numberOfLines={1}>
            {mine ? tr("common.me") : (profile?.displayName ?? tr("common.members"))}
          </Text>
          <Text variant="micro" color="textFaint" style={{ fontWeight: "500" }}>
            {postTime(comment.createdAt)}
          </Text>
        </View>
        <Text variant="callout" selectable>
          {comment.content}
        </Text>
      </View>
      <PressableScale haptic="light" hitSlop={10} onPress={() => onMore(comment)} accessibilityLabel={mine ? tr("social.deleteComment") : tr("common.reportOrBlock")} style={styles.more}>
        <Ellipsis size={18} color={palette.ink300} />
      </PressableScale>
    </Animated.View>
  );
});

/** 輸入列：自己管文字狀態（打字不會讓整個面板重繪） */
function Composer({ placeholder, onSend, bottomPad }: { placeholder: string; onSend: (t: string) => boolean; bottomPad: number }) {
  const { tr } = useT();
  const { c } = useTheme();
  const [text, setText] = useState("");
  const can = text.trim().length > 0;
  return (
    <View style={[styles.composer, { backgroundColor: c.surface, borderTopColor: c.line, paddingBottom: bottomPad }]}>
      <View style={[styles.inputBox, { backgroundColor: c.surfaceMuted }]}>
        <BottomSheetTextInput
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
          <Text variant="micro" color="textFaint" tabular style={{ alignSelf: "flex-end", marginBottom: 12 }}>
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
        style={[styles.sendBtn, { backgroundColor: can ? c.primary : c.line }]}
      >
        <ArrowUp size={20} strokeWidth={2.8} color={palette.white} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  thumb: { width: 48, height: 48, borderRadius: 10 },
  empty: { alignItems: "center", paddingTop: 28 },
  comment: { flexDirection: "row", gap: 10, paddingVertical: 9 },
  commentHead: { flexDirection: "row", alignItems: "baseline", gap: 8, marginBottom: 1 },
  more: { width: 28, height: 28, alignItems: "center", justifyContent: "center", marginTop: 2 },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 14, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
  inputBox: { flex: 1, flexDirection: "row", borderRadius: 22, paddingLeft: 16, paddingRight: 10, minHeight: 44 },
  input: { flex: 1, fontSize: 16, paddingTop: 11, paddingBottom: 11, maxHeight: 120 },
  sendBtn: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  twoButtons: { flexDirection: "row", gap: 10, marginTop: 18 },
});
