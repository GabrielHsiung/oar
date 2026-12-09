import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { AppState, Linking, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { CameraView, useCameraPermissions, type CameraType } from "expo-camera";
import { useIsFocused } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, ChevronDown, Images, RefreshCcw } from "lucide-react-native";
import { todayKey } from "@paipai/core/dates";
import { dayStatus, getMyRooms, getMyTasks, getRoomMembers, isScheduledOn, mySession, roomStreak, snapFeed } from "@paipai/core/selectors";
import type { Task } from "@paipai/core/types";
import { selectState, useData } from "@/data/store";
import { TAB_BAR_HEIGHT } from "@/features/nav/TabBar";
import { haptics } from "@/lib/haptics";
import { storage } from "@/lib/storage";
import { palette, radii, shadow, useTheme } from "@/theme";
import { spring } from "@/theme/motion";
import { Avatar } from "@/ui/Avatar";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { PhotoTile } from "@/ui/PhotoTile";
import { PressableScale } from "@/ui/PressableScale";
import { Screen } from "@/ui/Screen";
import { Sheet } from "@/ui/Sheet";
import { Skeleton } from "@/ui/Skeleton";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";

/**
 * 快門（相機首頁，docs/RN-UX.md §5.1）——M0 骨架：
 * 版面、尺寸、相機預覽、權限狀態、房間膠囊＋選擇 Sheet、任務列、快門外觀與手感都是最終樣子；
 * 按快門「拍照＝出發／抵達／打卡」在 M1 接上（現在會提示）。
 *
 * 版面固定不捲動：所有高度在第一次 render 用螢幕尺寸算好，任何狀態切換方框與快門都不移動。
 */
const TOP = 48;
const DIAL = 44;
const SHUTTER_ROW = 104;
const HANDLE = 52;

type Mode = "depart" | "arrive" | "checkin" | "share";
const MODE: Record<Mode, { label: string; ring: string }> = {
  depart: { label: "出發", ring: palette.sun400 },
  arrive: { label: "抵達", ring: palette.coral400 },
  checkin: { label: "打卡", ring: palette.leaf500 },
  share: { label: "分享", ring: palette.sea500 },
};
const SHARE_ONLY = "__share__";

export default function SnapScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const toast = useToast();
  const state = useData(selectState);

  // 尺寸：螢幕矮（< 700pt）時朋友列縮小
  const friendsH = height < 700 ? 64 : 84;
  const avail = height - insets.top - TOP - friendsH - DIAL - SHUTTER_ROW - HANDLE - TAB_BAR_HEIGHT - insets.bottom - 16;
  const frame = Math.max(200, Math.min(width - 24, avail));

  // 房間與任務（記在 MMKV，下次打開記得）
  const rooms = useMemo(() => (state ? getMyRooms(state).filter((r) => r.status === "active") : []), [state]);
  const [roomId, setRoomId] = useState<string | null>(() => storage.getString("snap:room") ?? null);
  const room = rooms.find((r) => r.id === roomId) ?? rooms[0] ?? null;
  const tasks = useMemo(() => {
    if (!state || !room) return [];
    const today = todayKey();
    const all = getMyTasks(state, room.id);
    return [...all.filter((t) => isScheduledOn(t, today)), ...all.filter((t) => !isScheduledOn(t, today))];
  }, [state, room]);
  const [taskId, setTaskId] = useState<string | null>(() => storage.getString("snap:task") ?? null);
  const task = taskId === SHARE_ONLY ? null : (tasks.find((t) => t.id === taskId) ?? tasks[0] ?? null);
  const session = state ? mySession(state) : null;
  const mode: Mode = session ? "arrive" : !task ? "share" : task.trackingType === "time" ? "depart" : "checkin";

  const streak = state && room ? roomStreak(state, room.id) : 0;
  const [picker, setPicker] = useState(false);

  const pickRoom = useCallback((id: string) => {
    haptics.select();
    setRoomId(id);
    storage.set("snap:room", id);
    setPicker(false);
  }, []);
  const pickTask = useCallback((id: string) => {
    haptics.select();
    setTaskId(id);
    storage.set("snap:task", id);
  }, []);

  // 快門
  const flash = useSharedValue(0);
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));
  const onShutter = () => {
    haptics.medium();
    flash.value = withSequence(withTiming(0.9, { duration: 40 }), withTiming(0, { duration: 160 }));
    toast("下一版就能拍照出發囉 📸");
  };

  return (
    <Screen>
      {/* 1. 頂列：房間膠囊＋連續天數 */}
      <View style={[styles.top, { height: TOP }]}>
        {state ? (
          <PressableScale
            onPress={() => (session ? toast("抵達之後就能換房間囉") : setPicker(true))}
            haptic="select"
            accessibilityLabel={room ? `目前的旅程：${room.name}，換一個` : "選擇旅程"}
            style={[styles.capsule, { backgroundColor: c.surface }, shadow("press", c.shadow)]}
          >
            <View style={[styles.capsuleDot, { backgroundColor: session ? palette.coral400 : palette.sea400 }]} />
            <Text variant="callout" numberOfLines={1} style={{ maxWidth: 170, fontWeight: "700" }}>
              {room?.name ?? "還沒有旅程"}
            </Text>
            <ChevronDown size={18} color={c.textMuted} />
          </PressableScale>
        ) : (
          <Skeleton width={140} height={36} radius={radii.pill} />
        )}
        {streak > 0 && (
          <View style={[styles.streak, { backgroundColor: c.accentSoft }]} accessibilityLabel={`連續 ${streak} 天`}>
            <Text variant="callout" style={{ color: palette.sun700, fontWeight: "800" }} tabular>
              🔥 {streak}
            </Text>
          </View>
        )}
      </View>

      {/* 2. 朋友列 */}
      <FriendsRow height={friendsH} roomId={room?.id ?? null} />

      {/* 3. 方框 */}
      <View style={styles.frameWrap}>
        <View style={[styles.frame, { width: frame, height: frame, backgroundColor: c.camera }, shadow("float", c.shadow)]}>
          <CameraBox />
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "#fff" }, flashStyle]} />
        </View>
      </View>

      {/* 4. 任務列 */}
      <View style={{ height: DIAL, justifyContent: "center" }}>
        {state ? (
          <TaskStrip tasks={tasks} selected={task?.id ?? SHARE_ONLY} onPick={pickTask} locked={!!session} onLocked={() => toast("抵達之後就能換任務囉")} />
        ) : (
          <View style={styles.dialSkeleton}>
            <Skeleton width={64} height={28} radius={radii.pill} />
            <Skeleton width={80} height={28} radius={radii.pill} />
            <Skeleton width={64} height={28} radius={radii.pill} />
          </View>
        )}
      </View>

      {/* 5. 快門列 */}
      <View style={[styles.shutterRow, { height: SHUTTER_ROW }]}>
        <RoundButton label="相簿" onPress={() => toast("下一版就能從相簿選照片")}>
          <Images size={22} color={c.text} />
        </RoundButton>
        <View style={{ alignItems: "center" }}>
          <Text variant="micro" style={{ color: MODE[mode].ring === palette.sun400 ? palette.sun700 : MODE[mode].ring, marginBottom: 6 }}>
            {MODE[mode].label}
          </Text>
          <Shutter ring={MODE[mode].ring} onPress={onShutter} label={`快門：${MODE[mode].label}`} />
        </View>
        <FlipButton />
      </View>

      {/* 6. 大家的瞬間（M1 上滑進照片串） */}
      <MomentsHandle onPress={() => toast("大家的瞬間：下一版開放")} />

      <Sheet open={picker} onClose={() => setPicker(false)}>
        <Text variant="headline" style={{ marginBottom: 12 }}>
          要拍給哪個旅程？
        </Text>
        <View style={{ gap: 4 }}>
          {rooms.map((r) => (
            <PressableScale key={r.id} onPress={() => pickRoom(r.id)} scaleTo={0.98} accessibilityLabel={r.name} style={styles.roomRow}>
              <RoomThumb roomId={r.id} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {r.name}
                </Text>
                <Text variant="caption" color="textMuted">
                  {state ? getRoomMembers(state, r.id).length : 0} 人
                </Text>
              </View>
              {r.id === room?.id && <Check size={22} color={c.primary} strokeWidth={2.6} />}
            </PressableScale>
          ))}
          {rooms.length === 0 && (
            <Text variant="callout" color="textMuted">
              還沒有旅程，到「旅程」分頁建立或加入一個吧。
            </Text>
          )}
        </View>
      </Sheet>
    </Screen>
  );
}

/** 房間在 Sheet 裡的小封面：最新一張照片，沒有就是天空色 */
function RoomThumb({ roomId }: { roomId: string }) {
  const latest = useData((s) => (s.state ? (snapFeed(s.state, roomId)[0]?.photo ?? null) : null));
  if (!latest) return <LinearGradient colors={[palette.sea100, palette.sea300]} style={styles.thumb} />;
  return <PhotoTile photoRef={latest} id={`thumb-${roomId}`} style={styles.thumb} radius={12} />;
}

/** 相機：只在這個分頁看得到、而且 App 在前景時開著（省電、Android 不搶相機） */
const CameraBox = memo(function CameraBox() {
  const focused = useIsFocused();
  const [appActive, setAppActive] = useState(AppState.currentState === "active");
  const [perm, request] = useCameraPermissions();
  const facing = useFacing();

  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setAppActive(s === "active"));
    return () => sub.remove();
  }, []);

  if (!perm) return null;
  if (!perm.granted) {
    const denied = !perm.canAskAgain;
    return (
      <View style={styles.permission}>
        <Mascot mood={denied ? "sleepy" : "wave"} size={92} />
        <Text variant="bodyStrong" align="center" style={{ color: "#fff", marginTop: 10 }}>
          {denied ? "相機還沒打開" : "拍拍想看看你在做什麼"}
        </Text>
        <Button
          title={denied ? "去設定打開" : "打開相機"}
          variant="sun"
          size="md"
          onPress={() => (denied ? void Linking.openSettings() : void request())}
          style={{ marginTop: 16, alignSelf: "center" }}
        />
      </View>
    );
  }
  return <CameraView style={StyleSheet.absoluteFill} facing={facing.value} active={focused && appActive} mirror={facing.value === "front"} />;
});

/** 前後鏡頭（快門列右邊的按鈕和方框共用） */
let facingNow: CameraType = "back";
const facingListeners = new Set<(f: CameraType) => void>();
function useFacing() {
  const [value, setValue] = useState<CameraType>(facingNow);
  useEffect(() => {
    facingListeners.add(setValue);
    return () => void facingListeners.delete(setValue);
  }, []);
  return { value };
}
function flipFacing() {
  facingNow = facingNow === "back" ? "front" : "back";
  facingListeners.forEach((l) => l(facingNow));
}

function FlipButton() {
  const { c } = useTheme();
  const r = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }] }));
  return (
    <RoundButton
      label="翻轉鏡頭"
      onPress={() => {
        r.value = withSpring(r.value + 180, spring.snappy);
        flipFacing();
      }}
    >
      <Animated.View style={style}>
        <RefreshCcw size={22} color={c.text} />
      </Animated.View>
    </RoundButton>
  );
}

function RoundButton({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <PressableScale onPress={onPress} haptic="light" accessibilityLabel={label} style={[styles.round, { backgroundColor: c.surface }, shadow("press", c.shadow)]}>
      {children}
    </PressableScale>
  );
}

/** 快門：外環顏色＝模式；按下縮到 0.9 */
function Shutter({ ring, onPress, label }: { ring: string; onPress: () => void; label: string }) {
  const { c } = useTheme();
  return (
    <PressableScale onPress={onPress} scaleTo={0.9} haptic={false} accessibilityLabel={label} style={[styles.shutter, { borderColor: ring }, shadow("float", c.shadow)]}>
      <LinearGradient colors={[palette.white, palette.sea50]} style={styles.shutterInner}>
        <Mascot size={46} />
      </LinearGradient>
    </PressableScale>
  );
}

/** 任務列（M1 換成會吸附的轉盤） */
function TaskStrip({ tasks, selected, onPick, locked, onLocked }: { tasks: Task[]; selected: string; onPick: (id: string) => void; locked: boolean; onLocked: () => void }) {
  const { c } = useTheme();
  const items = [...tasks.map((t) => ({ id: t.id, title: t.title })), { id: SHARE_ONLY, title: "只分享" }];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
      {items.map((it) => {
        const on = it.id === selected;
        return (
          <PressableScale
            key={it.id}
            onPress={() => (locked ? onLocked() : onPick(it.id))}
            haptic={false}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={it.title}
            style={[styles.chip, on && { backgroundColor: palette.sun100 }]}
          >
            <Text variant="callout" numberOfLines={1} style={{ maxWidth: 140, color: on ? palette.sun700 : c.textMuted, fontWeight: on ? "800" : "600" }}>
              {it.title}
            </Text>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

/** 朋友列：房間成員，今天拍過的人有藍色環（M1 換成限時動態的環） */
function FriendsRow({ height, roomId }: { height: number; roomId: string | null }) {
  const { c } = useTheme();
  const state = useData(selectState);
  const people = useMemo(() => {
    if (!state || !roomId) return null;
    const today = todayKey();
    return getRoomMembers(state, roomId).map((m) => ({ m, done: dayStatus(state, roomId, m.userId, today).allDone }));
  }, [state, roomId]);
  const size = height < 80 ? 44 : 56;
  return (
    <View style={{ height, justifyContent: "center" }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.friends}>
        {people
          ? people.map(({ m, done }) => (
              <View key={m.userId} style={styles.friend} accessibilityLabel={`${m.profile.displayName}${done ? "，今天完成了" : ""}`}>
                <Avatar profile={m.profile} size={size} ring={done ? palette.sea400 : c.line} />
                <Text variant="micro" color="textMuted" numberOfLines={1} style={{ maxWidth: size + 8, fontWeight: "600" }}>
                  {m.profile.displayName}
                </Text>
              </View>
            ))
          : Array.from({ length: 5 }, (_, i) => <Skeleton key={i} width={size} height={size} radius={size / 2} style={{ marginRight: 14 }} />)}
      </ScrollView>
    </View>
  );
}

function MomentsHandle({ onPress }: { onPress: () => void }) {
  const { c } = useTheme();
  const latest = useData((s) => s.state);
  const photos = useMemo(() => (latest ? snapFeed(latest).slice(0, 3) : []), [latest]);
  return (
    <PressableScale onPress={onPress} haptic="light" scaleTo={0.98} accessibilityLabel="大家的瞬間" style={[styles.handle, { height: HANDLE }]}>
      <View style={[styles.grabber, { backgroundColor: c.line }]} />
      <View style={styles.handleRow}>
        <View style={{ flexDirection: "row" }}>
          {photos.map((p, i) => (
            <PhotoTile
              key={p.id}
              id={p.id}
              photoRef={p.photo}
              radius={8}
              style={[styles.handleThumb, { borderColor: c.bg, marginLeft: i ? -10 : 0, transform: [{ rotate: `${(i - 1) * 6}deg` }] }]}
            />
          ))}
        </View>
        <Text variant="callout" style={{ fontWeight: "700" }}>
          大家的瞬間
        </Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16 },
  capsule: { flexDirection: "row", alignItems: "center", gap: 8, height: 38, paddingLeft: 12, paddingRight: 10, borderRadius: radii.pill },
  capsuleDot: { width: 10, height: 10, borderRadius: 5 },
  streak: { height: 34, paddingHorizontal: 12, borderRadius: radii.pill, alignItems: "center", justifyContent: "center" },
  friends: { paddingHorizontal: 16, alignItems: "center" },
  friend: { alignItems: "center", gap: 4, marginRight: 14 },
  frameWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  frame: { borderRadius: 36, overflow: "hidden" },
  permission: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  dialSkeleton: { flexDirection: "row", justifyContent: "center", gap: 10 },
  strip: { paddingHorizontal: 16, alignItems: "center", gap: 6, flexGrow: 1, justifyContent: "center" },
  chip: { height: 32, paddingHorizontal: 14, borderRadius: radii.pill, alignItems: "center", justifyContent: "center" },
  shutterRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-evenly" },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  shutter: { width: 84, height: 84, borderRadius: 42, borderWidth: 6, padding: 4 },
  shutterInner: { flex: 1, borderRadius: 40, alignItems: "center", justifyContent: "center" },
  handle: { alignItems: "center", justifyContent: "flex-start" },
  grabber: { width: 36, height: 5, borderRadius: 3, marginBottom: 8 },
  handleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  handleThumb: { width: 26, height: 26, borderWidth: 2 },
  roomRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  thumb: { width: 44, height: 44, borderRadius: 12 },
});
