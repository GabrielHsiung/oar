/**
 * 房間設定 `/room/[roomId]/settings`（RN-UX §6.2、M2-12；網頁 r/[roomId]/settings 的原生版，原生 push 頁）。
 * - 房主：加入申請（核可／婉拒）、房名、封面（6 個插畫＋相簿照片）、主題（Plus 主題預覽可看，選了跳 Plus 面板）、公開／私人
 * - 所有人：每日提醒時間、我的通知、邀請碼（系統分享／複製）、成員
 * - 危險區在最下面：封存（只影響我的列表）、退出（成員）、結束旅程／刪除房間（房主）→ 一律 ConfirmSheet
 * 每個開關按下就存（樂觀），Toast 說存了什麼。
 */
import { useState, type ReactNode } from "react";
import {
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { router, type Href } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Lock,
  MoreHorizontal,
} from "lucide-react-native";
import { formatDateShort } from "@paipai/core/dates";
import { myLimits } from "@paipai/core/plans";
import {
  getRoom,
  getRoomMembers,
  isAdmin,
  pendingJoinRequests,
} from "@paipai/core/selectors";
import type { CoverKey, NotifyPrefs, Room } from "@paipai/core/types";
import { selectState, useActions, useData } from "@/data/store";
import { haptics } from "@/lib/haptics";
import { savePendingPhoto } from "@/lib/photos";
import { palette, radii, shadow, useTheme } from "@/theme";
import { Avatar } from "@/ui/Avatar";
import { Button } from "@/ui/Button";
import { PressableScale } from "@/ui/PressableScale";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { ConfirmSheet } from "../ConfirmSheet";
import {
  COVER_KEYS,
  COVER_LABEL,
  CoverArt,
  CoverIllustration,
} from "../CoverArt";
import { pickCoverPhoto } from "../coverPhoto";
import { Chip, Field } from "../form";
import { shareInvite } from "../invite";
import { GOAL_MODE_INFO } from "../labels";
import { PlusLockedSheet } from "../PlusSheets";
import { ROOM_THEMES, useRoomColors } from "../theme";
import { useT } from "@/i18n";
import { SafetySheet } from "@/features/social/SafetySheet";
import { usePlan } from "@/features/settings/hooks";
import { PublicRulesSheet } from "@/features/social/PublicRulesSheet";

const HOURS = Array.from({ length: 19 }, (_, i) => i + 5); // 05–23
const MINUTES = [0, 15, 30, 45];
const pad = (n: number) => String(n).padStart(2, "0");

export function RoomSettingsScreen({ roomId }: { roomId: string }) {
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const state = useData(selectState);
  const room = state ? getRoom(state, roomId) : undefined;
  const colors = useRoomColors(room);
  if (!state || !room) {
    return (
      <View
        style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top }]}
      >
        <Header title={tr("roomSettings.roomSettings")} />
      </View>
    );
  }
  return <Body room={room} accent={colors.primary} />;
}

function Header({ title, subtitle }: { title: string; subtitle?: string }) {
  const { tr } = useT();
  const { c } = useTheme();
  return (
    <View style={styles.header}>
      <PressableScale
        haptic="light"
        onPress={() =>
          router.canGoBack() ? router.back() : router.replace("/rooms")
        }
        testID="page-back"
        accessibilityLabel={tr("common.back")}
        style={[
          styles.back,
          { backgroundColor: c.surface },
          shadow("press", c.shadow),
        ]}
      >
        <ChevronLeft size={24} color={c.text} strokeWidth={2.4} />
      </PressableScale>
      <View style={{ flex: 1, alignItems: "center", marginRight: 44 }}>
        <Text variant="bodyStrong">{title}</Text>
        {!!subtitle && (
          <Text variant="micro" color="textMuted" numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
    </View>
  );
}

function Group({ title, children }: { title?: string; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ marginTop: 22 }}>
      {!!title && (
        <Text
          variant="caption"
          color="textMuted"
          style={{ fontWeight: "700", marginLeft: 6, marginBottom: 8 }}
        >
          {title}
        </Text>
      )}
      <View
        style={[
          styles.group,
          { backgroundColor: c.surface },
          shadow("card", c.shadow),
        ]}
      >
        {children}
      </View>
    </View>
  );
}

function Row({
  title,
  value,
  onPress,
  right,
  danger,
  first,
}: {
  title: string;
  value?: string;
  onPress?: () => void;
  right?: ReactNode;
  danger?: boolean;
  first?: boolean;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const body = (
    <View
      style={[
        styles.row,
        !first && {
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: c.line,
        },
      ]}
    >
      <Text
        variant="body"
        style={{
          flex: 1,
          color: danger ? c.danger : c.text,
          fontWeight: danger ? "700" : "500",
        }}
      >
        {title}
      </Text>
      {!!value && (
        <Text
          variant="callout"
          color="textMuted"
          numberOfLines={1}
          style={{ maxWidth: "55%" }}
        >
          {value}
        </Text>
      )}
      {right ?? (onPress && <ChevronRight size={18} color={c.textFaint} />)}
    </View>
  );
  return onPress ? (
    <PressableScale
      haptic="light"
      scaleTo={0.99}
      onPress={onPress}
      accessibilityLabel={
        value ? tr("roomSettings.titleValue", { title, value }) : title
      }
    >
      {body}
    </PressableScale>
  ) : (
    body
  );
}

function Toggle({ on, accent }: { on: boolean; accent: string }) {
  const { c } = useTheme();
  return (
    <View style={[styles.switch, { backgroundColor: on ? accent : c.line }]}>
      <View style={[styles.knob, on && { alignSelf: "flex-end" }]} />
    </View>
  );
}

function Body({ room, accent }: { room: Room; accent: string }) {
  // 封面面板的 3 欄格子：寬度用螢幕寬算（百分比寬＋aspectRatio 在換行列裡會算成 0 高）
  const { width: winW } = useWindowDimensions();
  const coverW = Math.floor((winW - 44 - 20) / 3);
  const coverH = Math.round(coverW / 1.5);
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const state = useData(selectState)!;
  const actions = useActions();
  const toast = useToast();
  const me = state.currentUserId;
  const admin = isAdmin(state, room.id);
  const active = room.status === "active";
  const members = getRoomMembers(state, room.id);
  const mine = state.members.find(
    (m) => m.roomId === room.id && m.userId === me
  );
  const requests = admin ? pendingJoinRequests(state, room.id) : [];
  const canThemes = myLimits(state).premiumThemes;

  const [nameOpen, setNameOpen] = useState(false);
  const [name, setName] = useState(room.name);
  const [coverOpen, setCoverOpen] = useState(false);
  const [plusOpen, setPlusOpen] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [hour, setHour] = useState(() =>
    Number(mine?.reminderTime?.slice(0, 2) ?? 21)
  );
  const [minute, setMinute] = useState(() =>
    Number(mine?.reminderTime?.slice(3, 5) ?? 0)
  );
  const [confirm, setConfirm] = useState<
    null | "leave" | "end" | "delete" | "archive"
  >(null);
  const [previewTheme, setPreviewTheme] = useState<string | null | undefined>(
    undefined
  );
  /** 房主點成員旁的「⋯」：移出房間 */
  const [manage, setManage] = useState<{ userId: string; name: string } | null>(
    null
  );
  const { isPlus } = usePlan();
  /** 公開房、自訂封面照片＝Plus */
  const [lock, setLock] = useState<"public" | "photo" | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  /** 免費帳號把公開房關掉：之後要再公開得要 Plus → 先提醒 */
  const [privateWarn, setPrivateWarn] = useState(false);

  const run = (r: { ok: boolean; error?: string }, msg: string) => {
    if (!r.ok) {
      haptics.warning();
      toast(r.error ?? tr("roomSettings.didntSaveTryAgain"));
      return false;
    }
    haptics.light();
    toast(msg);
    return true;
  };

  const setPrefs = (patch: Partial<NotifyPrefs>, msg: string) =>
    run(actions.setNotifyPrefs(room.id, patch), msg);

  const pickPhoto = async () => {
    if (!isPlus) return setLock("photo");
    const uri = await pickCoverPhoto();
    if (!uri) return;
    const ref = await savePendingPhoto(uri, room.id).catch(() => null);
    if (!ref) return toast(tr("roomSettings.thePhotoDidntSaveTry"));
    setCoverOpen(false);
    run(
      actions.updateRoomSettings(room.id, { coverPhoto: ref }),
      tr("roomSettings.newCoverIsIn")
    );
  };

  const leaveToWall = () => {
    router.dismissTo("/rooms" as Href);
  };

  const shownTheme =
    previewTheme !== undefined ? previewTheme : room.theme ?? null;
  const mode = GOAL_MODE_INFO[room.goalMode];

  return (
    <View
      style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top }]}
    >
      <Header title={tr("roomSettings.roomSettings")} subtitle={room.name} />
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: insets.bottom + 40,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* 封面預覽 */}
        <View style={[styles.cover, shadow("card", c.shadow)]}>
          <CoverArt
            cover={room.cover}
            photo={room.coverPhoto}
            theme={shownTheme}
            recyclingKey={`${room.id}-settings`}
            iconSize={56}
          />
        </View>

        {admin && active && requests.length > 0 && (
          <Group
            title={tr("roomSettings.wantToJoin", { count: requests.length })}
          >
            {requests.map((r, i) => (
              <View
                key={r.id}
                style={[
                  styles.request,
                  i > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: c.line,
                  },
                ]}
              >
                <Avatar profile={r.profile} size={40} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {r.profile?.displayName ?? tr("roomSettings.newFriend")}
                  </Text>
                  {!!r.message && (
                    <Text variant="caption" color="textMuted" numberOfLines={2}>
                      {tr("roomSettings.quotedMessage", { message: r.message })}
                    </Text>
                  )}
                </View>
                <Button
                  title={tr("roomSettings.decline")}
                  size="md"
                  variant="secondary"
                  onPress={() =>
                    run(
                      actions.decideJoinRequest(r.id, false),
                      tr("roomSettings.declined")
                    )
                  }
                  style={{ paddingHorizontal: 12 }}
                />
                <Button
                  title={tr("roomSettings.approve")}
                  size="md"
                  onPress={() =>
                    run(
                      actions.decideJoinRequest(r.id, true),
                      tr("roomSettings.welcomeAboard", {
                        v:
                          r.profile?.displayName ??
                          tr("roomSettings.newFriend"),
                      })
                    )
                  }
                  style={{ paddingHorizontal: 14 }}
                />
              </View>
            ))}
          </Group>
        )}

        {admin && active ? (
          <>
            <Group title={tr("roomSettings.room")}>
              <Row
                first
                title={tr("roomSettings.name")}
                value={room.name}
                onPress={() => (setName(room.name), setNameOpen(true))}
              />
              <Row
                title={tr("roomSettings.cover")}
                value={
                  room.coverPhoto
                    ? tr("common.photos")
                    : COVER_LABEL[room.cover]
                }
                onPress={() => setCoverOpen(true)}
              />
              <Row
                title={tr("roomSettings.publicRoom")}
                value={
                  room.visibility === "public"
                    ? tr("roomSettings.anyoneCanRequestToJoin")
                    : tr("roomSettings.inviteCodeOnly")
                }
                onPress={() =>
                  room.visibility !== "public" && !isPlus
                    ? setLock("public")
                    : room.visibility !== "public"
                    ? setRulesOpen(true)
                    : !isPlus
                    ? setPrivateWarn(true)
                    : run(
                        actions.updateRoomSettings(room.id, {
                          visibility:
                            room.visibility === "public" ? "private" : "public",
                        }),
                        room.visibility === "public"
                          ? tr("roomSettings.nowInviteCodeOnly")
                          : tr("roomSettings.publicNowOthersCanRequest")
                      )
                }
                right={
                  <Toggle on={room.visibility === "public"} accent={accent} />
                }
              />
            </Group>
            <Text
              variant="caption"
              color="textMuted"
              style={{
                fontWeight: "700",
                marginLeft: 6,
                marginTop: 22,
                marginBottom: 8,
              }}
            >
              {tr("roomSettings.theme")}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 10, paddingVertical: 4 }}
            >
              <ThemeTile
                label={tr("roomSettings.default")}
                emoji="☁️"
                on={!room.theme}
                onPress={() => (
                  setPreviewTheme(undefined),
                  run(
                    actions.updateRoomSettings(room.id, { theme: null }),
                    tr("roomSettings.backToTheDefaultTheme")
                  )
                )}
              />
              {ROOM_THEMES.map((t) => (
                <ThemeTile
                  key={t.id}
                  label={t.name}
                  emoji={t.emoji}
                  color={t.ramp[400]}
                  on={room.theme === t.id}
                  locked={!canThemes}
                  onPress={() => {
                    if (!canThemes) {
                      setPreviewTheme(t.id);
                      setPlusOpen(true);
                      return;
                    }
                    run(
                      actions.updateRoomSettings(room.id, { theme: t.id }),
                      tr("roomSettings.switchedTo", { name: t.name })
                    );
                  }}
                />
              ))}
            </ScrollView>
          </>
        ) : (
          <Group title={tr("roomSettings.room")}>
            <Row
              first
              title={tr("roomSettings.timeframe")}
              value={`${formatDateShort(room.startDate)} – ${
                room.endDate
                  ? formatDateShort(room.endDate)
                  : tr("roomSettings.noEndDate")
              }`}
            />
            <Row
              title={tr("roomSettings.goalMode")}
              value={`${mode.emoji} ${mode.label}`}
            />
            <Row
              title={tr("roomSettings.whoCanEdit")}
              value={tr("roomSettings.owner")}
            />
          </Group>
        )}

        <Group title={tr("roomSettings.reminders")}>
          <Row
            first
            title={tr("common.dailyReminder")}
            value={
              mine?.reminderTime
                ? tr("roomSettings.everyDayAt", {
                    reminderTime: mine.reminderTime,
                  })
                : tr("common.off")
            }
            onPress={() => setReminderOpen(true)}
          />
        </Group>

        <Group title={tr("roomSettings.myNotifications")}>
          {(
            [
              ["started", tr("roomSettings.whenBuddiesSetOff")],
              ["done", tr("roomSettings.whenBuddiesHitTodaysGoal")],
              ["chat", tr("roomSettings.newChatMessages")],
              ["posted", tr("roomSettings.aFriendJustSnappedPush")],
            ] as const
          ).map(([k, label], i) => {
            const on = mine?.notifyPrefs?.[k] ?? true;
            return (
              <Row
                key={k}
                first={i === 0}
                title={label}
                onPress={() =>
                  setPrefs(
                    { [k]: !on },
                    tr("roomSettings.labelValue", {
                      label,
                      v: on ? tr("roomSettings.off") : tr("roomSettings.on"),
                    })
                  )
                }
                right={<Toggle on={on} accent={accent} />}
              />
            );
          })}
        </Group>

        {active && (
          <Group title={tr("roomSettings.inviteFriends")}>
            <View style={styles.invite}>
              <Text tabular style={[styles.code, { color: accent }]} selectable>
                {room.inviteCode}
              </Text>
              <Text variant="caption" color="textMuted">
                {tr("roomSettings.people", {
                  count: members.length,
                  memberLimit: room.memberLimit,
                })}
              </Text>
              <View style={styles.inviteBtns}>
                <Button
                  title={tr("roomSettings.copy")}
                  variant="secondary"
                  size="md"
                  onPress={async () => {
                    await Clipboard.setStringAsync(room.inviteCode).catch(
                      () => undefined
                    );
                    haptics.light();
                    toast(tr("roomSettings.copiedPasteItToA"));
                  }}
                  style={{ flex: 1 }}
                />
                <Button
                  title={tr("roomSettings.shareInviteLink")}
                  size="md"
                  onPress={() => void shareInvite(room)}
                  style={{ flex: 1.6 }}
                />
              </View>
            </View>
          </Group>
        )}

        <Group title={tr("roomSettings.members", { count: members.length })}>
          {members.map((m, i) => (
            <View
              key={m.userId}
              style={[
                styles.member,
                i > 0 && {
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: c.line,
                },
              ]}
            >
              <Avatar profile={m.profile} size={36} />
              <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>
                {m.userId === me
                  ? tr("roomSettings.me", {
                      displayName: m.profile.displayName,
                    })
                  : m.profile.displayName}
              </Text>
              {m.role === "admin" && (
                <View
                  style={[styles.badge, { backgroundColor: palette.sun100 }]}
                >
                  <Text variant="micro" style={{ color: palette.sun700 }}>
                    {tr("roomSettings.owner")}
                  </Text>
                </View>
              )}
              {admin && m.role !== "admin" && m.userId !== me && (
                <PressableScale
                  haptic="light"
                  onPress={() =>
                    setManage({ userId: m.userId, name: m.profile.displayName })
                  }
                  hitSlop={10}
                  style={styles.memberMore}
                  accessibilityLabel={tr("social.removeFromRoom", {
                    name: m.profile.displayName,
                  })}
                  testID={`member-manage-${i}`}
                >
                  <MoreHorizontal size={20} color={c.textMuted} />
                </PressableScale>
              )}
            </View>
          ))}
        </Group>

        <Group title={tr("roomSettings.tidyUp")}>
          <Row
            first
            title={
              mine?.archivedAt
                ? tr("roomSettings.unarchive")
                : tr("roomSettings.archiveThisJourney")
            }
            value={
              mine?.archivedAt
                ? tr("roomSettings.putItBackOnThe")
                : tr("roomSettings.justHideItFromMy")
            }
            onPress={() =>
              mine?.archivedAt
                ? run(
                    actions.archiveRoom(room.id, false),
                    tr("roomSettings.backOnTheJourneyWall")
                  )
                : setConfirm("archive")
            }
          />
          {!admin && (
            <Row
              title={tr("roomSettings.leaveJourney")}
              danger
              onPress={() => setConfirm("leave")}
            />
          )}
          {admin && active && (
            <Row
              title={tr("roomSettings.endJourney")}
              danger
              onPress={() => setConfirm("end")}
            />
          )}
          {admin && (
            <Row
              title={tr("roomSettings.deleteRoom")}
              danger
              onPress={() => setConfirm("delete")}
            />
          )}
        </Group>
      </ScrollView>

      {manage && (
        <SafetySheet
          open
          onClose={() => setManage(null)}
          userId={manage.userId}
          name={manage.name}
          target={{ roomId: room.id }}
          start="remove"
        />
      )}

      {/* 名稱 */}
      <Sheet open={nameOpen} onClose={() => setNameOpen(false)}>
        <Text variant="headline">{tr("roomSettings.roomName")}</Text>
        <View style={{ marginTop: 12 }}>
          <Field
            inSheet
            value={name}
            onChangeText={setName}
            maxLength={30}
            counter={name.length}
            autoFocus
            accessibilityLabel={tr("roomSettings.roomName")}
          />
        </View>
        <Button
          title={tr("common.save")}
          disabled={!name.trim()}
          style={{ marginTop: 22 }}
          onPress={() => {
            if (
              run(
                actions.updateRoomSettings(room.id, { name: name.trim() }),
                tr("roomSettings.nameUpdated")
              )
            )
              setNameOpen(false);
          }}
        />
      </Sheet>

      {/* 封面 */}
      <Sheet open={coverOpen} onClose={() => setCoverOpen(false)}>
        <Text variant="headline">{tr("roomSettings.changeCover")}</Text>
        <View style={styles.covers}>
          {COVER_KEYS.map((k: CoverKey) => {
            const on = !room.coverPhoto && room.cover === k;
            return (
              <PressableScale
                key={k}
                haptic="select"
                onPress={() => {
                  setCoverOpen(false);
                  run(
                    actions.updateRoomSettings(room.id, {
                      cover: k,
                      coverPhoto: null,
                    }),
                    tr("roomSettings.switchToTheCover", { v: COVER_LABEL[k] })
                  );
                }}
                accessibilityLabel={COVER_LABEL[k]}
                accessibilityState={{ selected: on }}
                style={[
                  styles.coverTile,
                  {
                    width: coverW,
                    height: coverH,
                    borderColor: on ? accent : "transparent",
                  },
                ]}
              >
                <CoverIllustration
                  cover={k}
                  theme={room.theme}
                  iconSize={28}
                  style={{ borderRadius: 10 }}
                />
                {on && (
                  <View
                    style={[styles.coverCheck, { backgroundColor: accent }]}
                  >
                    <Check size={14} color="#fff" strokeWidth={3} />
                  </View>
                )}
              </PressableScale>
            );
          })}
        </View>
        <Button
          title={tr("roomSettings.pickOneFromYourLibrary")}
          variant="secondary"
          icon={<ImagePlus size={20} color={c.text} />}
          onPress={pickPhoto}
          style={{ marginTop: 14 }}
        />
      </Sheet>

      {/* 提醒時間 */}
      <Sheet open={reminderOpen} onClose={() => setReminderOpen(false)}>
        <Text variant="headline">
          {tr("roomSettings.whatTimeShouldIRemind")}
        </Text>
        <Text variant="caption" color="textMuted" style={{ marginTop: 2 }}>
          {tr("roomSettings.wellOnlyRemindYouIf")}
        </Text>
        <Text
          variant="display"
          tabular
          align="center"
          style={{ marginTop: 12, color: accent }}
        >
          {pad(hour)}:{pad(minute)}
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6, paddingVertical: 8 }}
          contentOffset={{ x: Math.max(0, (hour - 7) * 52), y: 0 }}
        >
          {HOURS.map((h) => (
            <Chip
              key={h}
              label={pad(h)}
              on={h === hour}
              accent={accent}
              onPress={() => setHour(h)}
              style={{ paddingHorizontal: 12 }}
            />
          ))}
        </ScrollView>
        <View style={{ flexDirection: "row", gap: 6, marginTop: 4 }}>
          {MINUTES.map((m) => (
            <Chip
              key={m}
              label={`:${pad(m)}`}
              on={m === minute}
              accent={accent}
              onPress={() => setMinute(m)}
              style={{ flex: 1 }}
            />
          ))}
        </View>
        <View style={{ gap: 10, marginTop: 18 }}>
          <Button
            title={tr("roomSettings.remindMeEveryDayAt", {
              pad: pad(hour),
              pad2: pad(minute),
            })}
            onPress={() => {
              if (
                run(
                  actions.setReminder(room.id, `${pad(hour)}:${pad(minute)}`),
                  tr("roomSettings.setEveryDayAt", {
                    pad: pad(hour),
                    pad2: pad(minute),
                  })
                )
              )
                setReminderOpen(false);
            }}
          />
          {mine?.reminderTime && (
            <Button
              title={tr("roomSettings.turnOffReminder")}
              variant="secondary"
              onPress={() => {
                if (
                  run(
                    actions.setReminder(room.id, null),
                    tr("roomSettings.reminderOff")
                  )
                )
                  setReminderOpen(false);
              }}
            />
          )}
        </View>
      </Sheet>

      <ConfirmSheet
        open={privateWarn}
        title={tr("roomSettings.privateWarnTitle")}
        body={tr("roomSettings.privateWarnBody")}
        confirm={tr("roomSettings.privateWarnConfirm")}
        onClose={() => setPrivateWarn(false)}
        onConfirm={() => {
          setPrivateWarn(false);
          run(actions.updateRoomSettings(room.id, { visibility: "private" }), tr("roomSettings.nowInviteCodeOnly"));
        }}
      />
      <PublicRulesSheet
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
        mode="owner"
        onAgree={() =>
          run(
            actions.updateRoomSettings(room.id, { visibility: "public" }),
            tr("roomSettings.publicNowOthersCanRequest")
          )
        }
      />
      <PlusLockedSheet
        open={!!lock}
        onClose={() => setLock(null)}
        title={
          lock === "public"
            ? tr("roomSettings.plusPublicTitle")
            : tr("roomSettings.plusPhotoTitle")
        }
        line={
          lock === "public"
            ? tr("roomSettings.plusPublicLine")
            : tr("roomSettings.plusPhotoLine")
        }
      />
      <PlusLockedSheet
        open={plusOpen}
        onClose={() => {
          setPlusOpen(false);
          setPreviewTheme(undefined);
        }}
      />

      <ConfirmSheet
        open={confirm === "archive"}
        title={tr("roomSettings.archiveThisJourney2")}
        body={tr("roomSettings.itsOnlyHiddenFromYour")}
        confirm={tr("roomSettings.archive")}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          if (
            run(
              actions.archiveRoom(room.id, true),
              tr("roomSettings.archivedFindItUnderArchived")
            )
          )
            leaveToWall();
        }}
      />
      <ConfirmSheet
        open={confirm === "leave"}
        title={tr("roomSettings.leave", { name: room.name })}
        body={tr("roomSettings.afterLeavingYouWontSee")}
        confirm={tr("roomSettings.leaveJourney")}
        danger
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          if (
            run(
              actions.leaveRoom(room.id),
              tr("roomSettings.youveLeftThanksForWalking")
            )
          )
            leaveToWall();
        }}
      />
      <ConfirmSheet
        open={confirm === "end"}
        title={tr("roomSettings.endThisJourney")}
        body={tr("roomSettings.everyoneCanStillSeeThe")}
        confirm={tr("roomSettings.endJourney")}
        danger
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          run(
            actions.endJourney(room.id),
            tr("roomSettings.journeyCompleteGreatWorkEveryone")
          );
        }}
      />
      <ConfirmSheet
        open={confirm === "delete"}
        title={tr("roomSettings.delete", { name: room.name })}
        body={tr("roomSettings.everyonesRecordsPhotosAndChats")}
        confirm={tr("roomSettings.deleteRoomPermanently")}
        danger
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          if (run(actions.deleteRoom(room.id), tr("roomSettings.roomDeleted")))
            leaveToWall();
        }}
      />
    </View>
  );
}

function ThemeTile({
  label,
  emoji,
  color,
  on,
  locked,
  onPress,
}: {
  label: string;
  emoji: string;
  color?: string;
  on: boolean;
  locked?: boolean;
  onPress: () => void;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  return (
    <PressableScale
      haptic="select"
      onPress={onPress}
      accessibilityLabel={`${label}${
        locked ? tr("roomSettings.plusTheme") : ""
      }`}
      accessibilityState={{ selected: on }}
      style={[
        styles.theme,
        {
          backgroundColor: c.surface,
          borderColor: on ? color ?? c.primary : c.line,
        },
        shadow("press", c.shadow),
      ]}
    >
      <View
        style={[
          styles.themeSwatch,
          { backgroundColor: color ?? palette.sea400 },
        ]}
      >
        <Text style={{ fontSize: 20 }}>{emoji}</Text>
      </View>
      <Text variant="caption" style={{ fontWeight: "700" }}>
        {label}
      </Text>
      {locked && (
        <View style={styles.lock}>
          <Lock size={12} color={palette.sun700} />
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  memberMore: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 4,
  },
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    height: 52,
  },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  cover: {
    height: 120,
    borderRadius: radii.card,
    overflow: "hidden",
    marginTop: 8,
  },
  group: { borderRadius: radii.lg, overflow: "hidden" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 16,
  },
  request: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12 },
  switch: {
    width: 46,
    height: 28,
    borderRadius: 14,
    padding: 3,
    justifyContent: "center",
  },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: "#fff" },
  invite: { alignItems: "center", padding: 18, gap: 4 },
  code: { fontSize: 36, lineHeight: 44, fontWeight: "800", letterSpacing: 6 },
  inviteBtns: {
    flexDirection: "row",
    gap: 10,
    alignSelf: "stretch",
    marginTop: 12,
  },
  member: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
  },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radii.pill },
  covers: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 14 },
  coverTile: { borderRadius: 12, borderWidth: 3, overflow: "hidden" },
  coverCheck: {
    position: "absolute",
    right: 6,
    top: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  theme: {
    width: 84,
    height: 96,
    borderRadius: radii.lg,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  themeSwatch: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  lock: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: palette.sun100,
    alignItems: "center",
    justifyContent: "center",
  },
});
