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
import {
  GOAL_TYPE_INFO,
  STATUS_STICKER,
  countdownText,
  exploreStatus,
  goalText,
  periodText,
} from "./meta";
import { localizeError, useT } from "@/i18n";
import { PublicRulesSheet } from "@/features/social/PublicRulesSheet";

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
  const { tr } = useT();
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
  const inState = !!(
    room &&
    state?.rooms.some((r) => r.id === room.id) &&
    state.members.some(
      (m) => m.roomId === room.id && m.userId === state.currentUserId
    )
  );
  const status = inState
    ? "member"
    : sent && (real === "open" || real === "rejected")
    ? "pending"
    : real;
  const requestId =
    room && state
      ? state.joinRequests.find(
          (j) =>
            j.roomId === room.id &&
            j.userId === state.currentUserId &&
            j.status === "pending"
        )?.id ?? null
      : null;

  // 申請前先看公開房守則（3 秒後才能同意）
  const [rules, setRules] = useState(false);
  const submit = () => {
    if (!room || busy) return;
    if (state && !canJoinAnotherRoom(state).ok) return onLimit();
    setRules(true);
  };
  const reallySubmit = async () => {
    if (!room || busy) return;
    if (state && !canJoinAnotherRoom(state).ok) return onLimit();
    setBusy(true);
    setError(null);
    const r = await actions.requestJoin(
      room.id,
      message.trim().slice(0, MAX_MESSAGE)
    );
    setBusy(false);
    if (!r.ok) {
      haptics.warning();
      if (isRoomLimitError(r.error)) return onLimit();
      setError(localizeError(r.error));
      return;
    }
    haptics.success();
    setSent(true);
    setMessage("");
    toast(tr("explore.requestSentItllShowUp"));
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
      setError(localizeError(r.error));
      return;
    }
    haptics.light();
    setSent(false);
    toast(tr("explore.requestCanceled"));
    onChanged();
  };

  const goRoom = () => {
    if (!room) return;
    onClose();
    router.push({
      pathname: "/room/[roomId]",
      params: { roomId: room.id },
    } as Href);
  };

  const footer = !room ? null : status === "member" ? (
    <Button title={tr("common.goToRoom")} onPress={goRoom} />
  ) : status === "pending" ? (
    <Button
      title={tr("explore.cancelRequest")}
      variant="secondary"
      onPress={cancel}
    />
  ) : status === "full" ? (
    <Button
      title={tr("explore.seeOtherRooms")}
      variant="secondary"
      onPress={onClose}
    />
  ) : (
    <Button
      title={
        status === "rejected"
          ? tr("explore.requestAgain")
          : tr("explore.requestToJoin")
      }
      busy={busy}
      onPress={() => void submit()}
    />
  );

  const sticker = room && status !== "open" ? STATUS_STICKER[status] : null;

  return (
    <>
      <PublicRulesSheet
        open={rules}
        onClose={() => setRules(false)}
        onAgree={() => void reallySubmit()}
        mode="join"
      />
      <ScrollSheet
        open={open && !!room}
        onClose={onClose}
        footer={footer}
        testID="room-preview"
      >
        {room && (
          <View>
            <View style={[styles.cover, shadow("card", c.shadow)]}>
              <CoverIllustration cover={room.cover} iconSize={56} />
              <View
                style={[
                  styles.goal,
                  { backgroundColor: "rgba(255,255,255,0.92)" },
                ]}
              >
                <Text variant="micro" style={{ color: palette.ink700 }}>
                  {GOAL_TYPE_INFO[room.goalType].emoji}{" "}
                  {GOAL_TYPE_INFO[room.goalType].label}
                </Text>
              </View>
              {sticker && (
                <Animated.View
                  key={status}
                  entering={ZoomIn.springify().damping(12)}
                  style={[
                    styles.sticker,
                    {
                      backgroundColor:
                        status === "member"
                          ? palette.leaf500
                          : status === "pending"
                          ? palette.sun400
                          : c.surface,
                    },
                  ]}
                >
                  <Text
                    variant="micro"
                    style={{
                      color:
                        status === "member"
                          ? palette.white
                          : status === "pending"
                          ? palette.ink900
                          : c.textMuted,
                    }}
                  >
                    {sticker.label}
                  </Text>
                </Animated.View>
              )}
            </View>

            <Text
              variant="headline"
              style={{ marginTop: 14 }}
              accessibilityRole="header"
            >
              {room.name}
            </Text>
            {!!room.ownerName && (
              <View style={styles.owner}>
                <Crown size={14} color={palette.sun700} />
                <Text variant="caption" color="textMuted">
                  {tr("explore.hostedBy", { ownerName: room.ownerName })}
                </Text>
              </View>
            )}
            {!!room.description && (
              <Text variant="callout" style={{ marginTop: 8, lineHeight: 22 }}>
                {room.description}
              </Text>
            )}

            <View style={[styles.facts, { backgroundColor: c.surfaceMuted }]}>
              <Fact
                icon={<Users size={17} color={c.textMuted} />}
                text={tr("explore.people2", {
                  memberCount: room.memberCount,
                  memberLimit: room.memberLimit,
                  v:
                    status === "open" &&
                    room.memberLimit - room.memberCount <= 2
                      ? tr("explore.onlySpotsLeft2", {
                          v: room.memberLimit - room.memberCount,
                        })
                      : "",
                })}
              />
              <Fact
                icon={<CalendarDays size={17} color={c.textMuted} />}
                text={tr("explore.periodCountdown", {
                  periodText: periodText(room),
                  countdownText: countdownText(room),
                })}
              />
              <Fact
                icon={<Target size={17} color={c.textMuted} />}
                text={goalText(room)}
              />
            </View>

            {!!room.mission && (
              <Quote
                label={tr("explore.whatWeWantToDo")}
                text={room.mission}
                emoji="🎯"
              />
            )}
            {!!room.motivation && room.motivation !== room.mission && (
              <Quote
                label={tr("explore.whyWereSettingOff")}
                text={room.motivation}
                emoji="💛"
              />
            )}

            {status === "pending" ? (
              <Animated.View
                entering={FadeIn}
                style={[styles.state, { backgroundColor: palette.sun100 }]}
              >
                <Mascot mood="clap" size={56} />
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong" style={{ color: palette.sun700 }}>
                    {tr("explore.sentWaitingForTheOwner")}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {tr("explore.wellLetYouKnowWhen")}
                  </Text>
                </View>
              </Animated.View>
            ) : status === "member" ? (
              <Animated.View
                entering={FadeIn}
                style={[styles.state, { backgroundColor: palette.leaf50 }]}
              >
                <Mascot mood="happy" size={56} />
                <Text
                  variant="bodyStrong"
                  style={{ color: palette.leaf600, flex: 1 }}
                >
                  {tr("explore.youreAlreadyPartOfThis")}
                </Text>
              </Animated.View>
            ) : status === "full" ? (
              <View style={[styles.state, { backgroundColor: c.surfaceMuted }]}>
                <Mascot mood="sleepy" size={56} />
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong">
                    {tr("explore.thisRoomIsFull")}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {tr("explore.checkBackWhenASpot")}
                  </Text>
                </View>
              </View>
            ) : (
              <View style={{ marginTop: 18 }}>
                {status === "rejected" && (
                  <Text
                    variant="caption"
                    style={[
                      styles.rejected,
                      {
                        backgroundColor: palette.coral100,
                        color: palette.coral700,
                      },
                    ]}
                  >
                    {tr("explore.yourLastRequestWasntAccepted")}
                  </Text>
                )}
                <Text
                  variant="caption"
                  color="textMuted"
                  style={{ fontWeight: "700", marginBottom: 8 }}
                >
                  {tr("explore.aNoteForTheOwner")}
                </Text>
                <Field
                  inSheet
                  multiline
                  value={message}
                  onChangeText={setMessage}
                  maxLength={MAX_MESSAGE}
                  counter={message.length}
                  placeholder={tr("explore.eGIWantTo")}
                  accessibilityLabel={tr("explore.requestMessage")}
                />
                <Text
                  variant="micro"
                  color="textFaint"
                  style={{ marginTop: 22, fontWeight: "500" }}
                >
                  {tr("explore.youllJoinOnceTheOwner")}
                </Text>
              </View>
            )}
            {!!error && (
              <Text
                variant="caption"
                style={{ color: c.danger, marginTop: 10 }}
                accessibilityLiveRegion="polite"
              >
                {error}
              </Text>
            )}
          </View>
        )}
      </ScrollSheet>
    </>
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

function Quote({
  label,
  text,
  emoji,
}: {
  label: string;
  text: string;
  emoji: string;
}) {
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
  cover: {
    height: 150,
    borderRadius: radii.lg,
    overflow: "hidden",
    marginTop: 4,
  },
  goal: {
    position: "absolute",
    top: 10,
    left: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  sticker: {
    position: "absolute",
    top: 10,
    right: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    transform: [{ rotate: "5deg" }],
  },
  owner: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  facts: { marginTop: 14, borderRadius: radii.lg, padding: 14, gap: 10 },
  fact: { flexDirection: "row", alignItems: "center", gap: 10 },
  quote: { flexDirection: "row", gap: 10, marginTop: 16 },
  state: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 18,
    padding: 14,
    borderRadius: radii.lg,
  },
  rejected: {
    padding: 10,
    borderRadius: radii.md,
    marginBottom: 12,
    overflow: "hidden",
  },
});
