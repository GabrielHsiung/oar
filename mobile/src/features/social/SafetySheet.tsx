/**
 * 別人的照片／留言／限時動態上的「⋯」：檢舉、封鎖（RN-UX §6.10；網頁 safety/SafetySheet.tsx 的原生版）。
 * 一個面板走完整個流程（選單 → 檢舉理由 → 完成；選單 → 確認封鎖 → 完成），語氣溫和、清楚說會發生什麼。
 *
 * 檢舉／封鎖一送出，那則內容就會從畫面消失（core selectors 樂觀過濾），連帶這個面板的主人也可能被卸載；
 * 所以先顯示「收到了」，等面板關起來才真的寫入（和網頁一樣）。
 */
import { memo, useCallback, useRef, useState, type ComponentType } from "react";
import { StyleSheet, Switch, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { SheetTextInput as BottomSheetTextInput } from "@/ui/Sheet";
import { Ban, Check, EyeOff, Flag, ShieldCheck, UserMinus, UserRound } from "lucide-react-native";
import { iBlocked, isAdmin } from "@paipai/core/selectors";
import type { ModerationKind } from "@paipai/core/store/actions";
import type { ID, ReportReason } from "@paipai/core/types";
import { haptics } from "@/lib/haptics";
import { palette, radii, shadow, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { useSocialStore } from "./bridge";
import { localized, tr, useT } from "@/i18n";

export const REPORT_REASONS: { id: ReportReason; label: string; emoji: string }[] = localized(() => [
  { id: "nudity", label: tr("social.nudityOrSexualContent"), emoji: "🙈" },
  { id: "harassment", label: tr("social.harassmentOrBullying"), emoji: "😣" },
  { id: "spam", label: tr("social.spam"), emoji: "📢" },
  { id: "violence", label: tr("social.violenceOrDanger"), emoji: "⚠️" },
  { id: "other", label: tr("social.somethingElse"), emoji: "💬" },
]);

export interface SafetyTarget {
  /** 被檢舉的是哪一則（不給＝只針對這個人） */
  kind?: "post" | "comment";
  id?: ID;
  roomId?: ID | null;
  /** 房主可以隱藏的那一則（照片是 record／journal，留言 comment，聊天 message） */
  moderate?: { kind: ModerationKind; id: ID };
}

type Step = "menu" | "report" | "block" | "reported" | "blocked" | "remove" | "removed";

export const SafetySheet = memo(function SafetySheet({
  open,
  onClose,
  userId,
  name,
  target,
  start = "menu",
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  userId: ID;
  name: string;
  target?: SafetyTarget;
  start?: "menu" | "report" | "block" | "remove";
  /** 檢舉或封鎖完成（內容已隱藏）：外層可以順便關掉限時動態 */
  onDone?: () => void;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const { state, actions } = useSocialStore();
  const toast = useToast();
  const [step, setStep] = useState<Step>(start);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(false);
  const blocked = state ? iBlocked(state, userId) : false;
  // 房主工具：我是這間房的房主、對方不是房主
  const roomId = target?.roomId ?? null;
  const owner = !!(state && roomId && isAdmin(state, roomId) && !isAdmin(state, roomId, userId) && userId !== state.currentUserId);
  const stillMember = !!(state && roomId && state.members.some((m) => m.roomId === roomId && m.userId === userId));
  const [ban, setBan] = useState(true);
  const pending = useRef<(() => void) | null>(null);
  const what = target?.kind === "comment" ? tr("social.thisComment") : target?.kind === "post" ? tr("social.thisPhoto") : target?.moderate?.kind === "message" ? tr("social.thisMessage") : name;

  const close = useCallback(() => {
    onClose();
    const run = pending.current;
    pending.current = null;
    // 關閉動畫結束後再寫入與重設，避免面板內容在滑下去時跳回第一步
    setTimeout(() => {
      run?.();
      setStep(start);
      setReason(null);
      setNote("");
      setAlsoBlock(false);
      setBan(true);
    }, 320);
  }, [onClose, start]);

  const sendReport = () => {
    if (!reason) return;
    const input = {
      targetType: target?.kind && target.id ? target.kind : ("user" as const),
      targetId: target?.id ?? userId,
      targetUserId: userId,
      roomId: target?.roomId ?? null,
      reason,
      note: note.trim().slice(0, 500),
      alsoBlock,
    };
    pending.current = () => {
      const r = actions.report(input);
      if (!r.ok) toast(r.error);
    };
    haptics.success();
    setStep("reported");
  };

  const block = () => {
    pending.current = () => {
      const r = actions.blockUser(userId);
      if (!r.ok) toast(r.error);
    };
    haptics.success();
    setStep("blocked");
  };

  const hide = () => {
    const mod = target?.moderate;
    if (!mod) return;
    pending.current = () => {
      const r = actions.hideContent(mod.kind, mod.id, true);
      toast(r.ok ? tr("social.hiddenForEveryone") : r.error);
    };
    haptics.success();
    close();
  };

  const remove = () => {
    if (!roomId) return;
    pending.current = () => {
      const r = actions.removeMember(roomId, userId, ban);
      if (!r.ok) toast(r.error);
    };
    haptics.success();
    setStep("removed");
  };

  const unblock = () => {
    const r = actions.unblockUser(userId);
    if (!r.ok) return toast(r.error);
    toast(tr("social.unblocked", { name }));
    close();
  };

  const finish = () => {
    close();
    onDone?.();
  };

  const title = step === "remove" ? tr("social.removeFromRoom", { name }) : step === "report" ? tr("social.report", { v: what === name ? ` ${name}` : what }) : step === "block" ? tr("social.block", { name }) : step === "menu" ? what : "";

  return (
    <Sheet open={open} onClose={close}>
      {!!title && (
        <Text variant="headline" style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      )}

      {step === "menu" && owner && (target?.moderate || stillMember) && (
        <>
          <Text variant="caption" color="textMuted" style={styles.ownerLabel}>
            {tr("social.ownerTools")}
          </Text>
          <View style={[styles.group, { backgroundColor: c.surface, marginBottom: 14 }, shadow("card", c.shadow)]}>
            {!!target?.moderate && <MenuRow icon={EyeOff} label={tr("social.hideForEveryone", { what })} onPress={hide} testID="safety-hide" />}
            {!!target?.moderate && stillMember && <View style={[styles.sep, { backgroundColor: c.line }]} />}
            {stillMember && <MenuRow icon={UserMinus} label={tr("social.removeFromRoom", { name })} danger onPress={() => setStep("remove")} testID="safety-remove" />}
          </View>
        </>
      )}

      {step === "menu" && (
        <View style={[styles.group, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
          <MenuRow icon={Flag} label={tr("social.report", { v: target?.kind ? what : ` ${name}` })} onPress={() => setStep("report")} />
          <View style={[styles.sep, { backgroundColor: c.line }]} />
          {blocked ? (
            <MenuRow icon={UserRound} label={tr("social.unblock", { name })} onPress={unblock} />
          ) : (
            <MenuRow icon={Ban} label={tr("social.block2", { name })} danger onPress={() => setStep("block")} />
          )}
        </View>
      )}

      {step === "report" && (
        <Animated.View entering={FadeIn.duration(dur.fast)}>
          <Text variant="caption" color="textMuted" style={styles.lead}>
            {tr("social.thanksForTellingUsReports", { name })}</Text>
          <View style={[styles.group, { backgroundColor: c.surface }, shadow("card", c.shadow)]} accessibilityRole="radiogroup" accessibilityLabel={tr("social.reasonForReporting")}>
            {REPORT_REASONS.map((r, i) => {
              const on = reason === r.id;
              return (
                <View key={r.id}>
                  {i > 0 && <View style={[styles.sep, { backgroundColor: c.line }]} />}
                  <PressableScale
                    haptic="select"
                    scaleTo={0.98}
                    onPress={() => setReason(r.id)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    style={styles.row}
                  >
                    <Text style={styles.emoji}>{r.emoji}</Text>
                    <Text variant={on ? "bodyStrong" : "body"} style={{ flex: 1 }}>
                      {r.label}
                    </Text>
                    <View style={{ width: 24, alignItems: "flex-end" }}>{on && <Check size={20} strokeWidth={2.8} color={c.primary} />}</View>
                  </PressableScale>
                </View>
              );
            })}
          </View>
          <Text variant="caption" color="textMuted" style={styles.fieldLabel}>
            {tr("social.anythingToAddOptional")}
          </Text>
          <BottomSheetTextInput
            value={note}
            onChangeText={(t) => setNote(t.slice(0, 500))}
            multiline
            maxLength={500}
            placeholder={tr("social.whatHappenedItHelpsUs")}
            placeholderTextColor={c.textFaint}
            selectionColor={c.primary}
            style={[styles.note, { backgroundColor: c.surface, color: c.text }, shadow("card", c.shadow)]}
          />
          {!blocked && (
            <PressableScale
              haptic="select"
              scaleTo={0.98}
              onPress={() => setAlsoBlock((v) => !v)}
              accessibilityRole="switch"
              accessibilityState={{ checked: alsoBlock }}
              style={[styles.switchRow, { backgroundColor: c.surface }, shadow("card", c.shadow)]}
            >
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" style={{ fontSize: 15 }}>
                  {tr("social.alsoBlock", { name })}
                </Text>
                <Text variant="caption" color="textMuted">
                  {tr("social.youWontSeeEachOthers")}
                </Text>
              </View>
              <Switch
                value={alsoBlock}
                onValueChange={setAlsoBlock}
                trackColor={{ true: c.primary, false: c.line }}
                thumbColor={palette.white}
                ios_backgroundColor={c.line}
              />
            </PressableScale>
          )}
          <Button title={tr("social.sendReport")} disabled={!reason} onPress={sendReport} style={{ marginTop: 18 }} />
        </Animated.View>
      )}

      {step === "block" && (
        <Animated.View entering={FadeIn.duration(dur.fast)}>
          <View style={[styles.group, styles.bullets, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
            <Bullet emoji="🙈" text={tr("social.youWontSeeEachOthers2")} />
            <Bullet emoji="🔕" text={tr("social.cantKnockOnYourDoor", { name })} />
            <Bullet emoji="🤫" text={tr("social.theyWontBeNotifiedUnblock")} />
          </View>
          <Text variant="caption" color="textMuted" style={styles.lead}>
            {tr("social.youllStillBeInThe")}
          </Text>
          <View style={styles.twoButtons}>
            <Button title={tr("common.neverMind")} variant="secondary" style={{ flex: 1 }} onPress={() => (start === "block" ? close() : setStep("menu"))} />
            <Button title={tr("social.block3")} variant="danger" style={{ flex: 1 }} onPress={block} />
          </View>
        </Animated.View>
      )}

      {step === "remove" && (
        <Animated.View entering={FadeIn.duration(dur.fast)}>
          <View style={[styles.group, styles.bullets, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
            <Bullet emoji="🚪" text={tr("social.removeLeavesRoom", { name })} />
            <Bullet emoji="🗂️" text={tr("social.removeKeepsRecords")} />
            <Bullet emoji="🤫" text={tr("social.removeNoNotice")} />
          </View>
          <PressableScale
            haptic="select"
            scaleTo={0.98}
            onPress={() => setBan((v) => !v)}
            accessibilityRole="switch"
            accessibilityState={{ checked: ban }}
            style={[styles.switchRow, { backgroundColor: c.surface }, shadow("card", c.shadow)]}
          >
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong" style={{ fontSize: 15 }}>
                {tr("social.dontLetBackIn")}
              </Text>
              <Text variant="caption" color="textMuted">
                {tr("social.dontLetBackInHint")}
              </Text>
            </View>
            <Switch value={ban} onValueChange={setBan} trackColor={{ true: c.primary, false: c.line }} thumbColor={palette.white} ios_backgroundColor={c.line} />
          </PressableScale>
          <View style={styles.twoButtons}>
            <Button title={tr("common.neverMind")} variant="secondary" style={{ flex: 1 }} onPress={() => (start === "remove" ? close() : setStep("menu"))} />
            <Button title={tr("social.removeAction")} variant="danger" style={{ flex: 1 }} onPress={remove} testID="safety-remove-confirm" />
          </View>
        </Animated.View>
      )}

      {step === "removed" && (
        <Animated.View entering={FadeIn.duration(dur.base)} style={styles.done}>
          <Mascot mood="happy" size={96} />
          <Text variant="headline" align="center" style={{ marginTop: 12 }}>
            {tr("social.removed", { name })}
          </Text>
          <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 6, maxWidth: 300 }}>
            {ban ? tr("social.removedBanned") : tr("social.removedCanRejoin")}
          </Text>
          <Button title={tr("common.ok")} onPress={close} style={{ marginTop: 18, alignSelf: "stretch" }} />
        </Animated.View>
      )}

      {(step === "reported" || step === "blocked") && (
        <Animated.View entering={FadeIn.duration(dur.base)} style={styles.done}>
          <Mascot mood="happy" size={96} />
          <Text variant="headline" align="center" style={{ marginTop: 12 }}>
            {step === "reported" ? tr("social.gotItThankYou") : tr("social.blocked", { name })}
          </Text>
          <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 6, maxWidth: 300 }}>
            {step === "reported"
              ? tr("social.wellTakeALookSoon", { v: target?.kind ? tr("social.weveRemovedFromYourScreen", { what }) : "", v2: alsoBlock ? tr("social.andWeveBlockedForYou", { name }) : "" })
              : tr("social.youWontSeeEachOthers3")}
          </Text>
          <View style={[styles.badge, { backgroundColor: c.successSoft }]}>
            <ShieldCheck size={15} color={palette.leaf600} />
            <Text variant="caption" style={{ color: palette.leaf600, fontWeight: "700" }}>
              {tr("social.paipaiWantsEveryoneToFeel")}
            </Text>
          </View>
          <Button title={tr("common.ok")} onPress={finish} style={{ marginTop: 18, alignSelf: "stretch" }} />
        </Animated.View>
      )}
    </Sheet>
  );
});

function MenuRow({ icon: Icon, label, onPress, danger, testID }: { icon: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>; label: string; onPress: () => void; danger?: boolean; testID?: string }) {
  const { c } = useTheme();
  return (
    <PressableScale haptic="select" scaleTo={0.98} onPress={onPress} style={styles.row} accessibilityLabel={label} testID={testID}>
      <View style={[styles.icon, { backgroundColor: danger ? palette.coral100 : c.surfaceMuted }]}>
        <Icon size={17} strokeWidth={2.3} color={danger ? palette.coral700 : palette.ink700} />
      </View>
      <Text variant="body" style={[{ flex: 1 }, danger && { color: palette.coral700, fontWeight: "600" }]}>
        {label}
      </Text>
    </PressableScale>
  );
}

function Bullet({ emoji, text }: { emoji: string; text: string }) {
  return (
    <View style={styles.bullet}>
      <Text style={{ fontSize: 16 }}>{emoji}</Text>
      <Text variant="callout" color="textMuted" style={{ flex: 1 }}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { marginBottom: 14, marginTop: 4 },
  ownerLabel: { marginBottom: 6, marginLeft: 4, fontWeight: "700" },
  group: { borderRadius: radii.lg, overflow: "hidden" },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 56 },
  row: { minHeight: 54, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16 },
  icon: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  emoji: { width: 30, textAlign: "center", fontSize: 20 },
  lead: { marginBottom: 12, marginTop: 2, paddingHorizontal: 4 },
  fieldLabel: { marginTop: 16, marginBottom: 6, paddingHorizontal: 4 },
  note: { minHeight: 84, borderRadius: radii.md, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontSize: 15, textAlignVertical: "top" },
  switchRow: { marginTop: 12, minHeight: 60, borderRadius: radii.md, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16 },
  bullets: { padding: 16, gap: 12 },
  bullet: { flexDirection: "row", gap: 10 },
  twoButtons: { flexDirection: "row", gap: 10, marginTop: 8 },
  done: { alignItems: "center", paddingTop: 8 },
  badge: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radii.pill, marginTop: 14 },
});
