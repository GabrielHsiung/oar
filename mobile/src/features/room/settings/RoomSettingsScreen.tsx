/**
 * 房間設定 `/room/[roomId]/settings`（RN-UX §6.2、M2-12；網頁 r/[roomId]/settings 的原生版，原生 push 頁）。
 * - 房主：加入申請（核可／婉拒）、房名、封面（6 個插畫＋相簿照片）、主題（Plus 主題預覽可看，選了跳 Plus 面板）、公開／私人
 * - 所有人：每日提醒時間、我的通知、邀請碼（系統分享／複製）、成員
 * - 危險區在最下面：封存（只影響我的列表）、退出（成員）、結束旅程／刪除房間（房主）→ 一律 ConfirmSheet
 * 每個開關按下就存（樂觀），Toast 說存了什麼。
 */
import { useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { router, type Href } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, ChevronLeft, ChevronRight, ImagePlus, Lock } from "lucide-react-native";
import { formatDateShort } from "@paipai/core/dates";
import { myLimits } from "@paipai/core/plans";
import { getRoom, getRoomMembers, isAdmin, pendingJoinRequests } from "@paipai/core/selectors";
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
import { COVER_KEYS, COVER_LABEL, CoverArt, CoverIllustration } from "../CoverArt";
import { pickCoverPhoto } from "../coverPhoto";
import { Chip, Field } from "../form";
import { shareInvite } from "../invite";
import { GOAL_MODE_INFO } from "../labels";
import { PlusLockedSheet } from "../PlusSheets";
import { ROOM_THEMES, useRoomColors } from "../theme";

const HOURS = Array.from({ length: 19 }, (_, i) => i + 5); // 05–23
const MINUTES = [0, 15, 30, 45];
const pad = (n: number) => String(n).padStart(2, "0");

export function RoomSettingsScreen({ roomId }: { roomId: string }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const state = useData(selectState);
  const room = state ? getRoom(state, roomId) : undefined;
  const colors = useRoomColors(room);
  if (!state || !room) {
    return (
      <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top }]}>
        <Header title="房間設定" />
      </View>
    );
  }
  return <Body room={room} accent={colors.primary} />;
}

function Header({ title, subtitle }: { title: string; subtitle?: string }) {
  const { c } = useTheme();
  return (
    <View style={styles.header}>
      <PressableScale haptic="light" onPress={() => (router.canGoBack() ? router.back() : router.replace("/rooms"))} accessibilityLabel="返回" style={[styles.back, { backgroundColor: c.surface }, shadow("press", c.shadow)]}>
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
        <Text variant="caption" color="textMuted" style={{ fontWeight: "700", marginLeft: 6, marginBottom: 8 }}>
          {title}
        </Text>
      )}
      <View style={[styles.group, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>{children}</View>
    </View>
  );
}

function Row({ title, value, onPress, right, danger, first }: { title: string; value?: string; onPress?: () => void; right?: ReactNode; danger?: boolean; first?: boolean }) {
  const { c } = useTheme();
  const body = (
    <View style={[styles.row, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }]}>
      <Text variant="body" style={{ flex: 1, color: danger ? c.danger : c.text, fontWeight: danger ? "700" : "500" }}>
        {title}
      </Text>
      {!!value && (
        <Text variant="callout" color="textMuted" numberOfLines={1} style={{ maxWidth: "55%" }}>
          {value}
        </Text>
      )}
      {right ?? (onPress && <ChevronRight size={18} color={c.textFaint} />)}
    </View>
  );
  return onPress ? (
    <PressableScale haptic="light" scaleTo={0.99} onPress={onPress} accessibilityLabel={value ? `${title}，${value}` : title}>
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
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const state = useData(selectState)!;
  const actions = useActions();
  const toast = useToast();
  const me = state.currentUserId;
  const admin = isAdmin(state, room.id);
  const active = room.status === "active";
  const members = getRoomMembers(state, room.id);
  const mine = state.members.find((m) => m.roomId === room.id && m.userId === me);
  const requests = admin ? pendingJoinRequests(state, room.id) : [];
  const canThemes = myLimits(state).premiumThemes;

  const [nameOpen, setNameOpen] = useState(false);
  const [name, setName] = useState(room.name);
  const [coverOpen, setCoverOpen] = useState(false);
  const [plusOpen, setPlusOpen] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [hour, setHour] = useState(() => Number(mine?.reminderTime?.slice(0, 2) ?? 21));
  const [minute, setMinute] = useState(() => Number(mine?.reminderTime?.slice(3, 5) ?? 0));
  const [confirm, setConfirm] = useState<null | "leave" | "end" | "delete" | "archive">(null);
  const [previewTheme, setPreviewTheme] = useState<string | null | undefined>(undefined);

  const run = (r: { ok: boolean; error?: string }, msg: string) => {
    if (!r.ok) {
      haptics.warning();
      toast(r.error ?? "沒有存到，再試一次");
      return false;
    }
    haptics.light();
    toast(msg);
    return true;
  };

  const setPrefs = (patch: Partial<NotifyPrefs>, msg: string) => run(actions.setNotifyPrefs(room.id, patch), msg);

  const pickPhoto = async () => {
    const uri = await pickCoverPhoto();
    if (!uri) return;
    const ref = await savePendingPhoto(uri, room.id).catch(() => null);
    if (!ref) return toast("照片沒有存到，再試一次");
    setCoverOpen(false);
    run(actions.updateRoomSettings(room.id, { coverPhoto: ref }), "換好封面了 ✨");
  };

  const leaveToWall = () => {
    router.dismissTo("/rooms" as Href);
  };

  const shownTheme = previewTheme !== undefined ? previewTheme : (room.theme ?? null);
  const mode = GOAL_MODE_INFO[room.goalMode];

  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top }]}>
      <Header title="房間設定" subtitle={room.name} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        {/* 封面預覽 */}
        <View style={[styles.cover, shadow("card", c.shadow)]}>
          <CoverArt cover={room.cover} photo={room.coverPhoto} theme={shownTheme} recyclingKey={`${room.id}-settings`} iconSize={56} />
        </View>

        {admin && active && requests.length > 0 && (
          <Group title={`想加入的人（${requests.length}）`}>
            {requests.map((r, i) => (
              <View key={r.id} style={[styles.request, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }]}>
                <Avatar profile={r.profile} size={40} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {r.profile?.displayName ?? "新朋友"}
                  </Text>
                  {!!r.message && (
                    <Text variant="caption" color="textMuted" numberOfLines={2}>
                      「{r.message}」
                    </Text>
                  )}
                </View>
                <Button title="婉拒" size="md" variant="secondary" onPress={() => run(actions.decideJoinRequest(r.id, false), "婉拒了")} style={{ paddingHorizontal: 12 }} />
                <Button title="同意" size="md" onPress={() => run(actions.decideJoinRequest(r.id, true), `歡迎 ${r.profile?.displayName ?? "新朋友"} 加入 🎉`)} style={{ paddingHorizontal: 14 }} />
              </View>
            ))}
          </Group>
        )}

        {admin && active ? (
          <>
            <Group title="房間">
              <Row first title="名稱" value={room.name} onPress={() => (setName(room.name), setNameOpen(true))} />
              <Row title="封面" value={room.coverPhoto ? "照片" : COVER_LABEL[room.cover]} onPress={() => setCoverOpen(true)} />
              <Row
                title="公開房間"
                value={room.visibility === "public" ? "大家都能申請加入" : "只有邀請碼"}
                onPress={() => run(actions.updateRoomSettings(room.id, { visibility: room.visibility === "public" ? "private" : "public" }), room.visibility === "public" ? "改成只有邀請碼能加入" : "公開了：別人可以申請加入")}
                right={<Toggle on={room.visibility === "public"} accent={accent} />}
              />
            </Group>
            <Text variant="caption" color="textMuted" style={{ fontWeight: "700", marginLeft: 6, marginTop: 22, marginBottom: 8 }}>
              主題
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
              <ThemeTile label="一般" emoji="☁️" on={!room.theme} onPress={() => (setPreviewTheme(undefined), run(actions.updateRoomSettings(room.id, { theme: null }), "換回一般主題"))} />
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
                    run(actions.updateRoomSettings(room.id, { theme: t.id }), `換上「${t.name}」了 ✨`);
                  }}
                />
              ))}
            </ScrollView>
          </>
        ) : (
          <Group title="房間">
            <Row first title="期間" value={`${formatDateShort(room.startDate)} – ${room.endDate ? formatDateShort(room.endDate) : "不設期限"}`} />
            <Row title="目標模式" value={`${mode.emoji} ${mode.label}`} />
            <Row title="誰可以改" value="房主" />
          </Group>
        )}

        <Group title="提醒">
          <Row
            first
            title="每日提醒"
            value={mine?.reminderTime ? `每天 ${mine.reminderTime}` : "關閉"}
            onPress={() => setReminderOpen(true)}
          />
        </Group>

        <Group title="我的通知">
          {(
            [
              ["started", "夥伴出發時"],
              ["done", "夥伴完成今天的目標"],
              ["chat", "聊天新訊息"],
              ["posted", "朋友剛拍了（推播）"],
            ] as const
          ).map(([k, label], i) => {
            const on = mine?.notifyPrefs?.[k] ?? true;
            return <Row key={k} first={i === 0} title={label} onPress={() => setPrefs({ [k]: !on }, `${label}：${on ? "不通知" : "會通知"}`)} right={<Toggle on={on} accent={accent} />} />;
          })}
        </Group>

        {active && (
          <Group title="邀請朋友">
            <View style={styles.invite}>
              <Text tabular style={[styles.code, { color: accent }]} selectable>
                {room.inviteCode}
              </Text>
              <Text variant="caption" color="textMuted">
                {members.length} / {room.memberLimit} 人
              </Text>
              <View style={styles.inviteBtns}>
                <Button
                  title="複製"
                  variant="secondary"
                  size="md"
                  onPress={async () => {
                    await Clipboard.setStringAsync(room.inviteCode).catch(() => undefined);
                    haptics.light();
                    toast("複製好了，貼給朋友吧");
                  }}
                  style={{ flex: 1 }}
                />
                <Button title="分享邀請連結" size="md" onPress={() => void shareInvite(room)} style={{ flex: 1.6 }} />
              </View>
            </View>
          </Group>
        )}

        <Group title={`成員（${members.length}）`}>
          {members.map((m, i) => (
            <View key={m.userId} style={[styles.member, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }]}>
              <Avatar profile={m.profile} size={36} />
              <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>
                {m.userId === me ? `${m.profile.displayName}（我）` : m.profile.displayName}
              </Text>
              {m.role === "admin" && (
                <View style={[styles.badge, { backgroundColor: palette.sun100 }]}>
                  <Text variant="micro" style={{ color: palette.sun700 }}>
                    房主
                  </Text>
                </View>
              )}
            </View>
          ))}
        </Group>

        <Group title="房間收納">
          <Row
            first
            title={mine?.archivedAt ? "取消封存" : "封存這個旅程"}
            value={mine?.archivedAt ? "回到旅程牆" : "只從我的列表收起來"}
            onPress={() => (mine?.archivedAt ? run(actions.archiveRoom(room.id, false), "放回旅程牆了") : setConfirm("archive"))}
          />
          {!admin && <Row title="退出旅程" danger onPress={() => setConfirm("leave")} />}
          {admin && active && <Row title="結束旅程" danger onPress={() => setConfirm("end")} />}
          {admin && <Row title="刪除房間" danger onPress={() => setConfirm("delete")} />}
        </Group>
      </ScrollView>

      {/* 名稱 */}
      <Sheet open={nameOpen} onClose={() => setNameOpen(false)}>
        <Text variant="headline">房間名稱</Text>
        <View style={{ marginTop: 12 }}>
          <Field inSheet value={name} onChangeText={setName} maxLength={30} counter={name.length} autoFocus accessibilityLabel="房間名稱" />
        </View>
        <Button
          title="儲存"
          disabled={!name.trim()}
          style={{ marginTop: 22 }}
          onPress={() => {
            if (run(actions.updateRoomSettings(room.id, { name: name.trim() }), "改好名字了")) setNameOpen(false);
          }}
        />
      </Sheet>

      {/* 封面 */}
      <Sheet open={coverOpen} onClose={() => setCoverOpen(false)}>
        <Text variant="headline">換封面</Text>
        <View style={styles.covers}>
          {COVER_KEYS.map((k: CoverKey) => {
            const on = !room.coverPhoto && room.cover === k;
            return (
              <PressableScale
                key={k}
                haptic="select"
                onPress={() => {
                  setCoverOpen(false);
                  run(actions.updateRoomSettings(room.id, { cover: k, coverPhoto: null }), `換成「${COVER_LABEL[k]}」封面`);
                }}
                accessibilityLabel={COVER_LABEL[k]}
                accessibilityState={{ selected: on }}
                style={[styles.coverTile, { borderColor: on ? accent : "transparent" }]}
              >
                <CoverIllustration cover={k} theme={room.theme} iconSize={28} style={{ borderRadius: 10 }} />
                {on && (
                  <View style={[styles.coverCheck, { backgroundColor: accent }]}>
                    <Check size={14} color="#fff" strokeWidth={3} />
                  </View>
                )}
              </PressableScale>
            );
          })}
        </View>
        <Button title="從相簿選一張" variant="secondary" icon={<ImagePlus size={20} color={c.text} />} onPress={pickPhoto} style={{ marginTop: 14 }} />
      </Sheet>

      {/* 提醒時間 */}
      <Sheet open={reminderOpen} onClose={() => setReminderOpen(false)}>
        <Text variant="headline">每天幾點提醒我？</Text>
        <Text variant="caption" color="textMuted" style={{ marginTop: 2 }}>
          那天還沒有紀錄才會提醒，不會吵
        </Text>
        <Text variant="display" tabular align="center" style={{ marginTop: 12, color: accent }}>
          {pad(hour)}:{pad(minute)}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 8 }} contentOffset={{ x: Math.max(0, (hour - 7) * 52), y: 0 }}>
          {HOURS.map((h) => (
            <Chip key={h} label={pad(h)} on={h === hour} accent={accent} onPress={() => setHour(h)} style={{ paddingHorizontal: 12 }} />
          ))}
        </ScrollView>
        <View style={{ flexDirection: "row", gap: 6, marginTop: 4 }}>
          {MINUTES.map((m) => (
            <Chip key={m} label={`:${pad(m)}`} on={m === minute} accent={accent} onPress={() => setMinute(m)} style={{ flex: 1 }} />
          ))}
        </View>
        <View style={{ gap: 10, marginTop: 18 }}>
          <Button
            title={`每天 ${pad(hour)}:${pad(minute)} 提醒我`}
            onPress={() => {
              if (run(actions.setReminder(room.id, `${pad(hour)}:${pad(minute)}`), `已設定：每天 ${pad(hour)}:${pad(minute)}`)) setReminderOpen(false);
            }}
          />
          {mine?.reminderTime && (
            <Button
              title="關掉提醒"
              variant="secondary"
              onPress={() => {
                if (run(actions.setReminder(room.id, null), "提醒關掉了")) setReminderOpen(false);
              }}
            />
          )}
        </View>
      </Sheet>

      <PlusLockedSheet
        open={plusOpen}
        onClose={() => {
          setPlusOpen(false);
          setPreviewTheme(undefined);
        }}
      />

      <ConfirmSheet
        open={confirm === "archive"}
        title="封存這個旅程？"
        body="只會從你的旅程牆收起來，其他人不受影響；紀錄都還在，隨時可以放回來。"
        confirm="封存"
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          if (run(actions.archiveRoom(room.id, true), "封存了，在旅程牆的「已封存」裡")) leaveToWall();
        }}
      />
      <ConfirmSheet
        open={confirm === "leave"}
        title={`退出「${room.name}」？`}
        body="退出後就看不到房間的照片和聊天了；想回來要再用邀請碼加入。"
        confirm="退出旅程"
        danger
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          if (run(actions.leaveRoom(room.id), "退出了，謝謝你一起走過這段")) leaveToWall();
        }}
      />
      <ConfirmSheet
        open={confirm === "end"}
        title="結束這段旅程？"
        body="結束後大家還看得到紀錄與成果，但不能再新增紀錄。"
        confirm="結束旅程"
        danger
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          run(actions.endJourney(room.id), "旅程完成 🎉 大家辛苦了");
        }}
      />
      <ConfirmSheet
        open={confirm === "delete"}
        title={`刪除「${room.name}」？`}
        body="所有人的紀錄、照片、聊天都會永久消失，沒辦法復原。只想收起來的話，可以改用「封存」。"
        confirm="永久刪除房間"
        danger
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          if (run(actions.deleteRoom(room.id), "房間刪除了")) leaveToWall();
        }}
      />
    </View>
  );
}

function ThemeTile({ label, emoji, color, on, locked, onPress }: { label: string; emoji: string; color?: string; on: boolean; locked?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <PressableScale
      haptic="select"
      onPress={onPress}
      accessibilityLabel={`${label}${locked ? "，Plus 主題" : ""}`}
      accessibilityState={{ selected: on }}
      style={[styles.theme, { backgroundColor: c.surface, borderColor: on ? (color ?? c.primary) : c.line }, shadow("press", c.shadow)]}
    >
      <View style={[styles.themeSwatch, { backgroundColor: color ?? palette.sea400 }]}>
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
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, height: 52 },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  cover: { height: 120, borderRadius: radii.card, overflow: "hidden", marginTop: 8 },
  group: { borderRadius: radii.lg, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, paddingHorizontal: 16 },
  request: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12 },
  switch: { width: 46, height: 28, borderRadius: 14, padding: 3, justifyContent: "center" },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: "#fff" },
  invite: { alignItems: "center", padding: 18, gap: 4 },
  code: { fontSize: 36, lineHeight: 44, fontWeight: "800", letterSpacing: 6 },
  inviteBtns: { flexDirection: "row", gap: 10, alignSelf: "stretch", marginTop: 12 },
  member: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingHorizontal: 16 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radii.pill },
  covers: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 14 },
  coverTile: { width: "31%", aspectRatio: 1.5, borderRadius: 12, borderWidth: 3, overflow: "hidden" },
  coverCheck: { position: "absolute", right: 6, top: 6, width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  theme: { width: 84, height: 96, borderRadius: radii.lg, borderWidth: 2, alignItems: "center", justifyContent: "center", gap: 6 },
  themeSwatch: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  lock: { position: "absolute", top: 6, right: 6, width: 20, height: 20, borderRadius: 10, backgroundColor: palette.sun100, alignItems: "center", justifyContent: "center" },
});
