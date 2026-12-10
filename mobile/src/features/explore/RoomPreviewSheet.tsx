/**
 * 公開房間預覽（探索頁點拍立得）：封面、房名、房主、說明、人數／期間／目標、使命與初衷，最下面是依狀態的主按鈕：
 * - 還沒加入：一句打招呼（選填 300 字）＋「申請加入」（沒通過過：「重新申請」）
 * - 申請中：「已送出，等房主核可」＋「取消申請」
 * - 已加入：「進房間」
 * - 已滿員：說明＋「看看其他房間」
 * - 同時參加的旅程到上限：不讓人填完才被擋——直接交給 onLimit（RoomLimitSheet：升級 Plus／先封存一個）
 */
import { memo, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { router, type Href } from "expo-router";
import Animated, { FadeIn, ZoomIn } from "react-native-reanimated";
import { CalendarDays, Crown, Target, Users } from "lucide-react-native";
import { canJoinAnotherRoom } from "@paipai/core/plans";
import type { PublicRoom } from "@paipai/core/types";
import { selectState, useActions, useData } from "@/data/store";
import { CoverIllustration } from "@/features/room/CoverArt";
import { Field } from "@/features/room/form";
import { isRoomLimitError } from "@/features/room/PlusSheets";
import { ScrollSheet } from "@/features/room/ScrollSheet";
import { haptics } from "@/lib/haptics";
import { palette, radii, shadow, useTheme } from "@/theme";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { GOAL_TYPE_INFO, STATUS_STICKER, countdownText, exploreStatus, goalText, periodText } from "./meta";

const MAX_MESSAGE = 300;

export const RoomPreviewSheet = memo(function RoomPreviewSheet({
  room,
  open,
  onClose,
  onChanged,
  onLimit,
}: {
  room: PublicRoom | null;
  open: boolean;
  onClose: () => void;
  /** 申請／取消後：重抓清單 */
  onChanged: () => void;
  onLimit: () => void;
}) {
  const { c } = useTheme();
  const actions = useActions();
  const toast = useToast();
  const state = useData(selectState);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** 送出後到清單重新抓好之前，先顯示「已送出」 */
  const [sent, setSent] = useState(false);

  useEffect(() => {
    setMessage("");
    setError(null);
    setSent(false);
  }, [room?.id]);

  const real = room ? exploreStatus(room) : "open";
  const inState = !!(room && state?.rooms.some((r) => r.id === room.id) && state.members.some((m) => m.roomId === room.id && m.userId === state.currentUserId));
  const status = inState ? "member" : sent && (real === "open" || real === "rejected") ? "pending" : real;
  const requestId = room && state ? (state.joinRequests.find((j) => j.roomId === room.id && j.userId === state.currentUserId && j.status === "pending")?.id ?? null) : null;

  const submit = async () => {
    if (!room || busy) return;
    if (state && !canJoinAnotherRoom(state).ok) return onLimit();
    setBusy(true);
    setError(null);
    const r = await actions.requestJoin(room.id, message.trim().slice(0, MAX_MESSAGE));
    setBusy(false);
    if (!r.ok) {
      haptics.warning();
      if (isRoomLimitError(r.error)) return onLimit();
      setError(r.error);
      return;
    }
    haptics.success();
    setSent(true);
    setMessage("");
    toast("已送出申請，房主同意後就會出現在旅程裡");
    onChanged();
  };

  const cancel = () => {
    if (!requestId) {
      setSent(false);
      onChanged();
      return;
    }
    const r = actions.cancelJoinRequest(requestId);
    if (!r.ok) {
      haptics.warning();
      setError(r.error);
      return;
    }
    haptics.light();
    setSent(false);
    toast("已取消申請");
    onChanged();
  };

  const goRoom = () => {
    if (!room) return;
    onClose();
    router.push({ pathname: "/room/[roomId]", params: { roomId: room.id } } as Href);
  };

  const footer = !room ? null : status === "member" ? (
    <Button title="進房間" onPress={goRoom} />
  ) : status === "pending" ? (
    <Button title="取消申請" variant="secondary" onPress={cancel} />
  ) : status === "full" ? (
    <Button title="看看其他房間" variant="secondary" onPress={onClose} />
  ) : (
    <Button title={status === "rejected" ? "重新申請" : "申請加入"} busy={busy} onPress={() => void submit()} />
  );

  const sticker = room && status !== "open" ? STATUS_STICKER[status] : null;

  return (
    <ScrollSheet open={open && !!room} onClose={onClose} footer={footer}>
      {room && (
        <View>
          <View style={[styles.cover, shadow("card", c.shadow)]}>
            <CoverIllustration cover={room.cover} iconSize={56} />
            <View style={[styles.goal, { backgroundColor: "rgba(255,255,255,0.92)" }]}>
              <Text variant="micro" style={{ color: palette.ink700 }}>
                {GOAL_TYPE_INFO[room.goalType].emoji} {GOAL_TYPE_INFO[room.goalType].label}
              </Text>
            </View>
            {sticker && (
              <Animated.View key={status} entering={ZoomIn.springify().damping(12)} style={[styles.sticker, { backgroundColor: status === "member" ? palette.leaf500 : status === "pending" ? palette.sun400 : c.surface }]}>
                <Text variant="micro" style={{ color: status === "member" ? palette.white : status === "pending" ? palette.ink900 : c.textMuted }}>
                  {sticker.label}
                </Text>
              </Animated.View>
            )}
          </View>

          <Text variant="headline" style={{ marginTop: 14 }} accessibilityRole="header">
            {room.name}
          </Text>
          {!!room.ownerName && (
            <View style={styles.owner}>
              <Crown size={14} color={palette.sun700} />
              <Text variant="caption" color="textMuted">
                {room.ownerName} 開的房間
              </Text>
            </View>
          )}
          {!!room.description && (
            <Text variant="callout" style={{ marginTop: 8, lineHeight: 22 }}>
              {room.description}
            </Text>
          )}

          <View style={[styles.facts, { backgroundColor: c.surfaceMuted }]}>
            <Fact icon={<Users size={17} color={c.textMuted} />} text={`${room.memberCount} / ${room.memberLimit} 人${status === "open" && room.memberLimit - room.memberCount <= 2 ? `・只剩 ${room.memberLimit - room.memberCount} 個位子` : ""}`} />
            <Fact icon={<CalendarDays size={17} color={c.textMuted} />} text={`${periodText(room)}・${countdownText(room)}`} />
            <Fact icon={<Target size={17} color={c.textMuted} />} text={goalText(room)} />
          </View>

          {!!room.mission && <Quote label="我們想一起完成" text={room.mission} emoji="🎯" />}
          {!!room.motivation && room.motivation !== room.mission && <Quote label="出發的初衷" text={room.motivation} emoji="💛" />}

          {status === "pending" ? (
            <Animated.View entering={FadeIn} style={[styles.state, { backgroundColor: palette.sun100 }]}>
              <Mascot mood="clap" size={56} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" style={{ color: palette.sun700 }}>
                  已送出，等房主核可
                </Text>
                <Text variant="caption" color="textMuted">
                  房主同意後會通知你，也會直接出現在旅程裡
                </Text>
              </View>
            </Animated.View>
          ) : status === "member" ? (
            <Animated.View entering={FadeIn} style={[styles.state, { backgroundColor: palette.leaf50 }]}>
              <Mascot mood="happy" size={56} />
              <Text variant="bodyStrong" style={{ color: palette.leaf600, flex: 1 }}>
                你已經是這裡的夥伴了
              </Text>
            </Animated.View>
          ) : status === "full" ? (
            <View style={[styles.state, { backgroundColor: c.surfaceMuted }]}>
              <Mascot mood="sleepy" size={56} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">這個房間已經滿員了</Text>
                <Text variant="caption" color="textMuted">
                  有空位時再來看看，或找找其他房間
                </Text>
              </View>
            </View>
          ) : (
            <View style={{ marginTop: 18 }}>
              {status === "rejected" && (
                <Text variant="caption" style={[styles.rejected, { backgroundColor: palette.coral100, color: palette.coral700 }]}>
                  上次的申請沒有通過，可以再說說你的想法、重新申請。
                </Text>
              )}
              <Text variant="caption" color="textMuted" style={{ fontWeight: "700", marginBottom: 8 }}>
                想跟房主說的話（選填）
              </Text>
              <Field
                inSheet
                multiline
                value={message}
                onChangeText={setMessage}
                maxLength={MAX_MESSAGE}
                counter={message.length}
                placeholder="例如：我也想養成晨讀習慣，會每天打卡！"
                accessibilityLabel="申請訊息"
              />
              <Text variant="micro" color="textFaint" style={{ marginTop: 22, fontWeight: "500" }}>
                房主核可後就會加入；你也可以隨時取消申請
              </Text>
            </View>
          )}
          {!!error && (
            <Text variant="caption" style={{ color: c.danger, marginTop: 10 }} accessibilityLiveRegion="polite">
              {error}
            </Text>
          )}
        </View>
      )}
    </ScrollSheet>
  );
});

function Fact({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <View style={styles.fact}>
      {icon}
      <Text variant="callout" tabular style={{ flex: 1 }}>
        {text}
      </Text>
    </View>
  );
}

function Quote({ label, text, emoji }: { label: string; text: string; emoji: string }) {
  return (
    <View style={styles.quote}>
      <Text style={{ fontSize: 20, lineHeight: 26 }}>{emoji}</Text>
      <View style={{ flex: 1 }}>
        <Text variant="caption" color="textMuted" style={{ fontWeight: "700" }}>
          {label}
        </Text>
        <Text variant="callout" style={{ marginTop: 2, lineHeight: 22 }}>
          {text}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { height: 150, borderRadius: radii.lg, overflow: "hidden", marginTop: 4 },
  goal: { position: "absolute", top: 10, left: 10, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radii.pill },
  sticker: { position: "absolute", top: 10, right: 10, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radii.pill, transform: [{ rotate: "5deg" }] },
  owner: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  facts: { marginTop: 14, borderRadius: radii.lg, padding: 14, gap: 10 },
  fact: { flexDirection: "row", alignItems: "center", gap: 10 },
  quote: { flexDirection: "row", gap: 10, marginTop: 16 },
  state: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 18, padding: 14, borderRadius: radii.lg },
  rejected: { padding: 10, borderRadius: radii.md, marginBottom: 12, overflow: "hidden" },
});
