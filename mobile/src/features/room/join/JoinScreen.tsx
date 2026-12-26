/**
 * 加入 `/join`（modal，RN-UX §6.7）：
 * - 大標「輸入邀請碼」＋6 格（大寫英數、自動跳格、貼上整串自動填、退格回上一格）；第 6 格填完自動送出
 * - 驗證中：格子依序上下跳（wave，每格延遲 40ms）；錯誤：格子左右抖＋Warning＋「找不到這個邀請碼，再確認一次？」
 * - 第 6 格填完先「看一眼」（RPC preview_room_by_code，v18）：房間拍立得掉下來＋名字＋人數＋「加入」，按了才真的加入；
 *   已經在裡面 → 「進房間」；已滿員／已結束 → 說明。預覽拿不到（舊後端、網路問題）就照舊直接加入。
 * - 成功：房間拍立得掉進畫面＋彩帶＋「歡迎加入「讀經小組」！」＋「去打個招呼」（→ 房間聊天）／「先去拍一張」
 * - 公開房間（/join?room=<id>）：先看預覽，「申請加入」→「已送出申請，房主同意後就會出現在旅程裡」
 * - 同時參加的旅程到上限：友善的 RoomLimitSheet（升級 Plus／先封存一個）
 * 深連結：app.paipai.social://join?code=XXXXXX、app.paipai.social://join/XXXXXX、https://…/join?code=XXXXXX
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { PublicRulesSheet } from "@/features/social/PublicRulesSheet";
import {
  BackHandler,
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
} from "react-native";
import { router, type Href } from "expo-router";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  cancelAnimation,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { X } from "lucide-react-native";
import { canJoinAnotherRoom } from "@paipai/core/plans";
import {
  getRoom,
  getRoomMembers,
  myJoinRequests,
} from "@paipai/core/selectors";
import type { CoverKey, PublicRoom } from "@paipai/core/types";
import { selectState, useActions, useData } from "@/data/store";
import { DEMO } from "@/data/demo-flag";
import type { PrototypeState } from "@paipai/core/types";
import { haptics } from "@/lib/haptics";
import { supabase } from "@/lib/supabase";
import { palette, radii, shadow, useTheme } from "@/theme";
import { spring } from "@/theme/motion";
import { Avatar } from "@/ui/Avatar";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Skeleton } from "@/ui/Skeleton";
import { Text } from "@/ui/Text";
import { CoverArt } from "../CoverArt";
import { Field } from "../form";
import { CODE_LENGTH, normalizeCode } from "../invite";
import { GOAL_MODE_INFO } from "../labels";
import { Confetti } from "../motion";
import { isRoomLimitError, RoomLimitSheet } from "../PlusSheets";
import { snapInRoom } from "../RoomScreen";
import { localizeError, useT } from "@/i18n";

type Phase = "input" | "checking" | "preview" | "joined" | "requested";

/** preview_room_by_code 的回傳（只有加入前該看到的欄位） */
interface CodePreview {
  id: string;
  name: string;
  cover: CoverKey;
  theme: string | null;
  members: number;
  memberLimit: number;
  status: string;
  joined: boolean;
}

/** null＝找不到；undefined＝沒辦法預覽（舊後端、網路錯誤）→ 直接加入 */
async function previewByCode(
  code: string
): Promise<CodePreview | null | undefined> {
  try {
    const { data, error } = await supabase.rpc("preview_room_by_code", {
      p_code: code,
    });
    if (error) return undefined;
    return (data as CodePreview | null) ?? null;
  } catch {
    return undefined;
  }
}

/** 示範模式（離線、沒有伺服器）：用本機的示範資料找邀請碼，給同樣的預覽 */
function demoPreviewByCode(
  state: PrototypeState | null,
  code: string
): CodePreview | null | undefined {
  if (!state) return undefined;
  const room = state.rooms.find(
    (r) => r.inviteCode.toUpperCase() === code.toUpperCase()
  );
  if (!room) return null;
  const members = state.members.filter((m) => m.roomId === room.id);
  return {
    id: room.id,
    name: room.name,
    cover: room.cover,
    theme: room.theme ?? null,
    members: members.length,
    memberLimit: room.memberLimit,
    status: room.status,
    joined: members.some((m) => m.userId === state.currentUserId),
  };
}

function Box({
  ch,
  i,
  focused,
  invalid,
  wave,
}: {
  ch: string;
  i: number;
  focused: boolean;
  invalid: boolean;
  wave: boolean;
}) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const y = useSharedValue(0);
  useEffect(() => {
    if (!wave || reduce) {
      cancelAnimation(y);
      y.value = withTiming(0, { duration: 120 });
      return;
    }
    y.value = withDelay(
      i * 40,
      withRepeat(
        withSequence(
          withTiming(-8, { duration: 180 }),
          withTiming(0, { duration: 180 })
        ),
        -1
      )
    );
    return () => cancelAnimation(y);
  }, [wave, reduce, i, y]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }],
  }));
  return (
    <Animated.View
      style={[
        styles.box,
        {
          backgroundColor: c.surface,
          borderColor: invalid
            ? c.danger
            : focused
            ? palette.sea500
            : ch
            ? palette.sea200
            : c.line,
        },
        shadow("press", c.shadow),
        style,
      ]}
    >
      <Text tabular style={{ fontSize: 28, fontWeight: "800", color: c.text }}>
        {ch}
      </Text>
      {focused && !ch && (
        <View style={[styles.caret, { backgroundColor: palette.sea500 }]} />
      )}
    </Animated.View>
  );
}

export function JoinScreen({
  initialCode,
  publicRoomId,
}: {
  initialCode?: string;
  publicRoomId?: string;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const actions = useActions();
  const state = useData(selectState);
  const [code, setCode] = useState(() => normalizeCode(initialCode ?? ""));
  const [phase, setPhase] = useState<Phase>("input");
  const [error, setError] = useState<string | null>(null);
  const [joined, setJoined] = useState<{ roomId: string; name: string } | null>(
    null
  );
  const [limit, setLimit] = useState(false);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<TextInputInstance>(null);
  const submitted = useRef<string | null>(null);
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.value }],
  }));

  // 一進來就說明上限（加入成功、正在離開時不跳）
  useEffect(() => {
    if (state && !canJoinAnotherRoom(state).ok && phase === "input")
      setLimit(true);
  }, [!!state]); // eslint-disable-line react-hooks/exhaustive-deps

  const [preview, setPreview] = useState<CodePreview | null>(null);

  const fail = useCallback(
    (msg: string) => {
      setPhase("input");
      haptics.warning();
      setError(msg);
      if (!reduce)
        shake.value = withSequence(
          withTiming(-10, { duration: 50 }),
          withTiming(10, { duration: 50 }),
          withTiming(-8, { duration: 50 }),
          withTiming(8, { duration: 50 }),
          withTiming(0, { duration: 50 })
        );
    },
    [reduce, shake]
  );

  const join = useCallback(
    async (value: string) => {
      setError(null);
      setPhase("checking");
      const r = await actions.joinRoom(value);
      if (!r.ok || !r.roomId) {
        if (!r.ok && isRoomLimitError(r.error)) {
          setPhase(preview ? "preview" : "input");
          haptics.warning();
          setLimit(true);
          return;
        }
        setPreview(null);
        fail(
          !r.ok && /找不到/.test(r.error) /* i18n-exempt: raw server error */
            ? tr("roomJoin.couldntFindThatInviteCode")
            : r.ok
            ? tr("roomJoin.couldntFindThatInviteCode")
            : localizeError(r.error)
        );
        return;
      }
      haptics.success();
      setTimeout(() => haptics.heavy(), 300);
      setJoined({
        roomId: r.roomId,
        name: r.roomName ?? tr("common.journeys"),
      });
      setPhase("joined");
    },
    [actions, fail, preview, tr]
  );

  /** 6 碼填完：先看一眼房間（拿不到預覽就直接加入） */
  const submit = useCallback(
    async (value: string) => {
      if (value.length !== CODE_LENGTH || phase === "checking") return;
      submitted.current = value;
      setError(null);
      setPhase("checking");
      const p = DEMO
        ? demoPreviewByCode(state, value)
        : await previewByCode(value);
      if (submitted.current !== value) return;
      if (p === undefined) return void join(value);
      if (p === null) return fail(tr("roomJoin.couldntFindThatInviteCode"));
      haptics.light();
      inputRef.current?.blur();
      setPreview(p);
      setPhase("preview");
    },
    [phase, join, fail, tr, state]
  );

  // 深連結帶進來、或第 6 格填完：自動送出（同一串只送一次）
  useEffect(() => {
    if (
      code.length === CODE_LENGTH &&
      submitted.current !== code &&
      !publicRoomId
    )
      void submit(code);
  }, [code, submit, publicRoomId]);

  useEffect(() => {
    if (!initialCode && !publicRoomId)
      setTimeout(() => inputRef.current?.focus(), 350);
  }, [initialCode, publicRoomId]);

  const close = () =>
    router.canGoBack() ? router.back() : router.replace("/rooms" as Href);

  const changeCode = useCallback(() => {
    setPreview(null);
    setPhase("input");
    setCode("");
    submitted.current = null;
    setTimeout(() => inputRef.current?.focus(), 200);
  }, []);

  // Android 返回鍵：看預覽時＝回到輸入邀請碼（和「換一個邀請碼」一樣）；其他時候交給導覽（關掉這個 modal）
  const backRef = useRef<() => boolean>(() => false);
  backRef.current = () => {
    if (limit) return false;
    if (!publicRoomId && preview && phase === "preview") {
      haptics.select();
      changeCode();
      return true;
    }
    return false;
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () =>
      backRef.current()
    );
    return () => sub.remove();
  }, []);

  if (phase === "joined" && joined)
    return <Joined roomId={joined.roomId} name={joined.name} />;
  const showPreview =
    !publicRoomId && !!preview && (phase === "preview" || phase === "checking");

  return (
    // 鍵盤開著時整頁往上讓：「加入」鈕留在鍵盤上面（之前被鍵盤蓋住，只能先收鍵盤才按得到）
    // （KeyboardAvoidingView 會自己設 paddingBottom，所以安全區留白放在裡面那層）
    <KeyboardAvoidingView
      behavior="padding"
      style={[styles.root, { backgroundColor: c.bg }]}
    >
      <View
        style={[
          styles.root,
          { paddingTop: insets.top + 4, paddingBottom: insets.bottom + 16 },
        ]}
      >
        <View style={styles.top}>
          <PressableScale
            haptic="light"
            onPress={close}
            testID="join-close"
            accessibilityLabel={tr("common.off")}
            style={[
              styles.round,
              { backgroundColor: c.surface },
              shadow("press", c.shadow),
            ]}
          >
            <X size={22} color={c.text} />
          </PressableScale>
        </View>

        {showPreview && preview ? (
          <CodePreviewCard
            p={preview}
            busy={phase === "checking"}
            onJoin={() => void join(code)}
            onChange={changeCode}
          />
        ) : publicRoomId ? (
          <PublicPreview
            roomId={publicRoomId}
            onLimit={() => setLimit(true)}
            onDone={() => setPhase("requested")}
            requested={phase === "requested"}
          />
        ) : (
          <View style={styles.body}>
            <Mascot
              mood={phase === "checking" ? "wow" : error ? "sleepy" : "wave"}
              size={96}
            />
            <Text
              variant="title"
              style={{ marginTop: 12 }}
              accessibilityRole="header"
            >
              {tr("common.enterInviteCode")}
            </Text>
            <Text variant="callout" color="textMuted" style={{ marginTop: 4 }}>
              {tr("roomJoin.the6LettersOrNumbers")}
            </Text>

            <PressableScale
              haptic={false}
              scaleTo={1}
              onPress={() => inputRef.current?.focus()}
              accessibilityLabel={tr("roomJoin.inviteCodeCharactersEntered", {
                count: code.length,
              })}
              style={{ marginTop: 28 }}
            >
              <Animated.View style={[styles.boxes, shakeStyle]}>
                {Array.from({ length: CODE_LENGTH }, (_, i) => (
                  <Box
                    key={i}
                    i={i}
                    ch={code[i] ?? ""}
                    focused={
                      focused && i === Math.min(code.length, CODE_LENGTH - 1)
                    }
                    invalid={!!error}
                    wave={phase === "checking"}
                  />
                ))}
              </Animated.View>
            </PressableScale>
            {/* 真正的輸入框藏起來：貼上整串、退格、自動完成都交給系統 */}
            <TextInput
              ref={inputRef}
              value={code}
              onChangeText={(v) => {
                const n = normalizeCode(v);
                if (n.length > code.length) haptics.select();
                setCode(n);
                if (error) setError(null);
                if (n.length < CODE_LENGTH) submitted.current = null;
              }}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              autoCapitalize="characters"
              autoCorrect={false}
              autoComplete="off"
              keyboardType="default"
              maxLength={CODE_LENGTH + 4}
              editable={phase === "input"}
              caretHidden
              style={styles.hidden}
              accessibilityLabel={tr("roomJoin.inviteCode")}
              testID="join-input"
            />
            <Text
              variant="callout"
              style={{ color: c.danger, marginTop: 14, minHeight: 22 }}
              accessibilityLiveRegion="polite"
            >
              {error ?? ""}
            </Text>
            <View style={{ flex: 1 }} />
            <Button
              title={
                phase === "checking"
                  ? tr("roomJoin.findingTheRoom")
                  : tr("roomJoin.join")
              }
              busy={phase === "checking"}
              disabled={code.length !== CODE_LENGTH}
              onPress={() => void submit(code)}
              style={{ alignSelf: "stretch" }}
              testID="join-submit"
            />
          </View>
        )}
        <RoomLimitSheet
          open={limit}
          onClose={() => setLimit(false)}
          onArchive={() => router.dismissTo("/rooms" as Href)}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

/** 邀請碼預覽：房間拍立得從上面掉下來（spring.bouncy，微歪）＋名字＋人數，「加入」才真的加入 */
function CodePreviewCard({
  p,
  busy,
  onJoin,
  onChange,
}: {
  p: CodePreview;
  busy: boolean;
  onJoin: () => void;
  onChange: () => void;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const y = useSharedValue(reduce ? 0 : -320);
  const r = useSharedValue(reduce ? -2 : -12);
  useEffect(() => {
    if (reduce) return;
    y.value = withSpring(0, spring.bouncy);
    r.value = withSpring(-2, spring.bouncy);
  }, [reduce, r, y]);
  const drop = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }, { rotate: `${r.value}deg` }],
  }));
  const full = !p.joined && p.members >= p.memberLimit;
  const ended = !p.joined && p.status !== "active";
  return (
    <View style={styles.body} testID="join-preview">
      <Animated.View
        style={[
          styles.polaroid,
          { backgroundColor: c.paper },
          shadow("float", c.shadow),
          drop,
        ]}
      >
        <View style={styles.polaroidPhoto}>
          <CoverArt cover={p.cover} theme={p.theme} iconSize={56} />
        </View>
        <Text
          variant="bodyStrong"
          align="center"
          numberOfLines={1}
          style={{ marginTop: 10, fontSize: 15 }}
        >
          {p.name}
        </Text>
      </Animated.View>
      <Text
        variant="title"
        align="center"
        style={{ marginTop: 24 }}
        numberOfLines={2}
      >
        {p.joined
          ? tr("roomJoin.youreAlreadyHere")
          : ended
          ? tr("roomJoin.thisJourneyHasEnded")
          : full
          ? tr("roomJoin.thisRoomIsFull")
          : tr("roomJoin.join2", { name: p.name })}
      </Text>
      <Text
        variant="callout"
        color="textMuted"
        align="center"
        style={{ marginTop: 6 }}
        tabular
      >
        {p.joined
          ? tr("roomJoin.headInAndSayHi")
          : ended
          ? tr("roomJoin.askYourFriendIfTheres")
          : full
          ? tr("roomJoin.peopleComeBackWhenA", {
              members: p.members,
              memberLimit: p.memberLimit,
            })
          : tr("roomJoin.peopleLetsSetOffTogether", {
              members: p.members,
              memberLimit: p.memberLimit,
            })}
      </Text>
      <View style={{ flex: 1 }} />
      <View style={{ gap: 10, alignSelf: "stretch" }}>
        {p.joined ? (
          <Button
            title={tr("common.goToRoom")}
            onPress={() =>
              router.replace({
                pathname: "/room/[roomId]",
                params: { roomId: p.id },
              } as Href)
            }
            testID="join-enter-room"
          />
        ) : !full && !ended ? (
          <Button
            title={busy ? tr("roomJoin.joining") : tr("roomJoin.join")}
            busy={busy}
            onPress={onJoin}
            testID="join-confirm"
          />
        ) : null}
        <Button
          title={tr("roomJoin.tryAnotherInviteCode")}
          variant="secondary"
          onPress={onChange}
          disabled={busy}
          testID="join-change"
        />
      </View>
    </View>
  );
}

function PublicPreview({
  roomId,
  onLimit,
  onDone,
  requested,
}: {
  roomId: string;
  onLimit: () => void;
  onDone: () => void;
  requested: boolean;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const actions = useActions();
  const state = useData(selectState);
  const [room, setRoom] = useState<PublicRoom | null | undefined>(undefined);
  const [message, setMessage] = useState("");
  const [rules, setRules] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending =
    !!state &&
    myJoinRequests(state).some(
      (j) => j.roomId === roomId && j.status === "pending"
    );

  useEffect(() => {
    let alive = true;
    void actions
      .fetchPublicRooms()
      .then(
        (list) => alive && setRoom(list.find((r) => r.id === roomId) ?? null)
      );
    return () => {
      alive = false;
    };
  }, [actions, roomId]);

  if (room === undefined)
    return (
      <View style={styles.body}>
        <Skeleton width="100%" height={180} radius={radii.card} />
        <Skeleton width="60%" height={26} style={{ marginTop: 18 }} />
        <Skeleton width="80%" height={16} style={{ marginTop: 10 }} />
      </View>
    );
  if (!room)
    return (
      <View style={[styles.body, { justifyContent: "center" }]}>
        <Mascot mood="sleepy" size={110} />
        <Text variant="headline" style={{ marginTop: 12 }}>
          {tr("roomJoin.thisRoomIsntAvailableAnymore")}
        </Text>
        <Text
          variant="callout"
          color="textMuted"
          align="center"
          style={{ marginTop: 4 }}
        >
          {tr("roomJoin.itMayHaveEndedFilled")}
        </Text>
      </View>
    );

  if (room.myStatus === "member" || (state && getRoom(state, roomId))) {
    return (
      <View style={[styles.body, { justifyContent: "center" }]}>
        <Text variant="headline">
          {tr("roomJoin.youreAlreadyIn", { name: room.name })}
        </Text>
        <Button
          title={tr("common.goToRoom")}
          onPress={() =>
            router.replace({
              pathname: "/room/[roomId]",
              params: { roomId },
            } as Href)
          }
          style={{ marginTop: 18, alignSelf: "stretch" }}
        />
      </View>
    );
  }

  const done = requested || pending || room.myStatus === "pending";
  const mode = GOAL_MODE_INFO[room.goalMode];
  return (
    <View style={styles.body}>
      <View style={[styles.preview, shadow("card", c.shadow)]}>
        <CoverArt cover={room.cover} iconSize={56} />
      </View>
      <Text
        variant="title"
        align="center"
        style={{ marginTop: 16 }}
        numberOfLines={2}
      >
        {room.name}
      </Text>
      <Text variant="caption" color="textMuted" style={{ marginTop: 4 }}>
        {tr("roomJoin.hostedByPeople", {
          ownerName: room.ownerName,
          memberCount: room.memberCount,
          memberLimit: room.memberLimit,
          emoji: mode.emoji,
          label: mode.label,
        })}
      </Text>
      {!!(room.motivation || room.mission) && (
        <Text
          variant="callout"
          align="center"
          style={{ marginTop: 12 }}
          numberOfLines={3}
        >
          {tr("roomJoin.quoted", { v: room.motivation || room.mission })}
        </Text>
      )}
      <View style={{ flex: 1 }} />
      {done ? (
        <View style={[styles.sent, { backgroundColor: palette.leaf50 }]}>
          <Text
            variant="bodyStrong"
            style={{ color: palette.leaf600 }}
            align="center"
          >
            {tr("roomJoin.requestSentItllShowUp")}
          </Text>
        </View>
      ) : (
        <View style={{ alignSelf: "stretch", gap: 10 }}>
          <Field
            value={message}
            onChangeText={setMessage}
            placeholder={tr("roomJoin.sayHiToTheOwner")}
            maxLength={300}
            accessibilityLabel={tr("roomJoin.requestMessage")}
          />
          {!!error && (
            <Text variant="caption" style={{ color: c.danger }}>
              {error}
            </Text>
          )}
          <Button
            title={tr("roomJoin.requestToJoin")}
            busy={busy}
            onPress={() => {
              if (state && !canJoinAnotherRoom(state).ok) return onLimit();
              setRules(true);
            }}
          />
          <PublicRulesSheet
            open={rules}
            onClose={() => setRules(false)}
            mode="join"
            onAgree={async () => {
              setBusy(true);
              const r = await actions.requestJoin(roomId, message);
              setBusy(false);
              if (!r.ok) {
                haptics.warning();
                if (isRoomLimitError(r.error)) onLimit();
                else setError(localizeError(r.error));
                return;
              }
              haptics.success();
              onDone();
            }}
          />
        </View>
      )}
    </View>
  );
}

function Joined({ roomId, name }: { roomId: string; name: string }) {
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const state = useData(selectState);
  const room = state ? getRoom(state, roomId) : undefined;
  const members = state && room ? getRoomMembers(state, roomId) : [];
  const y = useSharedValue(reduce ? 0 : -360);
  const r = useSharedValue(reduce ? 2 : 12);
  useEffect(() => {
    if (reduce) return;
    y.value = withSpring(0, spring.bouncy);
    r.value = withSpring(2, spring.bouncy);
  }, [reduce, r, y]);
  const drop = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }, { rotate: `${r.value}deg` }],
  }));

  // 進房間：把加入的 modal 換成房間頁（返回＝回到底下的分頁）
  const toRoom = () =>
    router.replace({ pathname: "/room/[roomId]", params: { roomId } } as Href);

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: c.bg,
          paddingTop: insets.top + 40,
          paddingBottom: insets.bottom + 16,
          paddingHorizontal: 24,
          alignItems: "center",
        },
      ]}
      testID="join-success"
    >
      <Animated.View
        style={[
          styles.polaroid,
          { backgroundColor: c.paper },
          shadow("float", c.shadow),
          drop,
        ]}
      >
        <View style={styles.polaroidPhoto}>
          <CoverArt
            cover={room?.cover ?? "boat"}
            photo={room?.coverPhoto}
            theme={room?.theme}
            iconSize={56}
          />
        </View>
        <View style={styles.polaroidMembers}>
          {members.slice(0, 5).map((m, i) => (
            <Avatar
              key={m.userId}
              profile={m.profile}
              size={26}
              ring={c.paper}
              style={i ? { marginLeft: -8 } : undefined}
            />
          ))}
        </View>
      </Animated.View>
      <Text variant="title" align="center" style={{ marginTop: 28 }}>
        {tr("roomJoin.welcomeTo", { name })}
      </Text>
      <Text
        variant="callout"
        color="textMuted"
        align="center"
        style={{ marginTop: 6 }}
      >
        {members.length > 1
          ? tr("roomJoin.buddiesAreWaitingForYou", { count: members.length })
          : tr("roomJoin.letsSetOffTogether")}
      </Text>
      <View style={{ flex: 1 }} />
      <View style={{ gap: 10, alignSelf: "stretch" }}>
        <Button
          title={tr("common.goToRoom")}
          onPress={toRoom}
          testID="join-go-room"
        />
        <Button
          title={tr("roomJoin.snapOneFirst")}
          variant="secondary"
          onPress={() => snapInRoom(roomId)}
          testID="join-snap"
        />
      </View>
      <Confetti />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: 14,
    height: 52,
    alignItems: "center",
  },
  round: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { flex: 1, alignItems: "center", paddingHorizontal: 24, paddingTop: 8 },
  boxes: { flexDirection: "row", gap: 8 },
  box: {
    width: 48,
    height: 60,
    borderRadius: radii.md,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  caret: { position: "absolute", width: 2, height: 26, borderRadius: 1 },
  hidden: { position: "absolute", opacity: 0, width: 1, height: 1 },
  preview: {
    width: "100%",
    height: 180,
    borderRadius: radii.card,
    overflow: "hidden",
  },
  sent: { alignSelf: "stretch", padding: 16, borderRadius: radii.lg },
  polaroid: { width: 230, padding: 10, paddingBottom: 14, borderRadius: 8 },
  polaroidPhoto: { height: 190, borderRadius: 4, overflow: "hidden" },
  polaroidMembers: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 10,
    minHeight: 26,
  },
});
