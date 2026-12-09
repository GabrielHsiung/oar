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
import { BottomSheetTextInput } from "@gorhom/bottom-sheet";
import { Ban, Check, Flag, ShieldCheck, UserRound } from "lucide-react-native";
import { iBlocked } from "@paipai/core/selectors";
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

export const REPORT_REASONS: { id: ReportReason; label: string; emoji: string }[] = [
  { id: "nudity", label: "不雅或裸露照片", emoji: "🙈" },
  { id: "harassment", label: "騷擾或霸凌", emoji: "😣" },
  { id: "spam", label: "垃圾訊息", emoji: "📢" },
  { id: "violence", label: "暴力或危險", emoji: "⚠️" },
  { id: "other", label: "其他", emoji: "💬" },
];

export interface SafetyTarget {
  /** 被檢舉的是哪一則（不給＝只針對這個人） */
  kind?: "post" | "comment";
  id?: ID;
  roomId?: ID | null;
}

type Step = "menu" | "report" | "block" | "reported" | "blocked";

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
  start?: "menu" | "report" | "block";
  /** 檢舉或封鎖完成（內容已隱藏）：外層可以順便關掉限時動態 */
  onDone?: () => void;
}) {
  const { c } = useTheme();
  const { state, actions } = useSocialStore();
  const toast = useToast();
  const [step, setStep] = useState<Step>(start);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(false);
  const blocked = state ? iBlocked(state, userId) : false;
  const pending = useRef<(() => void) | null>(null);
  const what = target?.kind === "comment" ? "這則留言" : target?.kind === "post" ? "這張照片" : name;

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

  const unblock = () => {
    const r = actions.unblockUser(userId);
    if (!r.ok) return toast(r.error);
    toast(`已解除封鎖 ${name}`);
    close();
  };

  const finish = () => {
    close();
    onDone?.();
  };

  const title = step === "report" ? `檢舉${what === name ? ` ${name}` : what}` : step === "block" ? `封鎖 ${name}？` : step === "menu" ? what : "";

  return (
    <Sheet open={open} onClose={close}>
      {!!title && (
        <Text variant="headline" style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      )}

      {step === "menu" && (
        <View style={[styles.group, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
          <MenuRow icon={Flag} label={`檢舉${target?.kind ? what : ` ${name}`}`} onPress={() => setStep("report")} />
          <View style={[styles.sep, { backgroundColor: c.line }]} />
          {blocked ? (
            <MenuRow icon={UserRound} label={`解除封鎖 ${name}`} onPress={unblock} />
          ) : (
            <MenuRow icon={Ban} label={`封鎖 ${name}`} danger onPress={() => setStep("block")} />
          )}
        </View>
      )}

      {step === "report" && (
        <Animated.View entering={FadeIn.duration(dur.fast)}>
          <Text variant="caption" color="textMuted" style={styles.lead}>
            謝謝你告訴我們。檢舉是匿名的，{name}不會知道是誰。
          </Text>
          <View style={[styles.group, { backgroundColor: c.surface }, shadow("card", c.shadow)]} accessibilityRole="radiogroup" accessibilityLabel="檢舉原因">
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
            想補充什麼嗎？（選填）
          </Text>
          <BottomSheetTextInput
            value={note}
            onChangeText={(t) => setNote(t.slice(0, 500))}
            multiline
            maxLength={500}
            placeholder="發生了什麼事，讓我們更快處理"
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
                  也封鎖 {name}
                </Text>
                <Text variant="caption" color="textMuted">
                  你們不會再看到彼此的照片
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
          <Button title="送出檢舉" disabled={!reason} onPress={sendReport} style={{ marginTop: 18 }} />
        </Animated.View>
      )}

      {step === "block" && (
        <Animated.View entering={FadeIn.duration(dur.fast)}>
          <View style={[styles.group, styles.bullets, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
            <Bullet emoji="🙈" text="你們不會再看到彼此的照片、留言和限時動態" />
            <Bullet emoji="🔕" text={`${name}不能再敲你`} />
            <Bullet emoji="🤫" text="不會通知對方；隨時可以在「我 › 已封鎖的人」解除" />
          </View>
          <Text variant="caption" color="textMuted" style={styles.lead}>
            你們還是會在同一個房間裡，房間的共同進度照常計算。
          </Text>
          <View style={styles.twoButtons}>
            <Button title="先不要" variant="secondary" style={{ flex: 1 }} onPress={() => (start === "block" ? close() : setStep("menu"))} />
            <Button title="封鎖" variant="danger" style={{ flex: 1 }} onPress={block} />
          </View>
        </Animated.View>
      )}

      {(step === "reported" || step === "blocked") && (
        <Animated.View entering={FadeIn.duration(dur.base)} style={styles.done}>
          <Mascot mood="happy" size={96} />
          <Text variant="headline" align="center" style={{ marginTop: 12 }}>
            {step === "reported" ? "收到了，謝謝你" : `已封鎖 ${name}`}
          </Text>
          <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 6, maxWidth: 300 }}>
            {step === "reported"
              ? `${target?.kind ? `${what}已經從你的畫面拿掉了。` : ""}我們會盡快看過${alsoBlock ? `，也幫你封鎖了 ${name}` : ""}。`
              : "你們不會再看到彼此的內容。想解除的話，到「我 › 已封鎖的人」。"}
          </Text>
          <View style={[styles.badge, { backgroundColor: c.successSoft }]}>
            <ShieldCheck size={15} color={palette.leaf600} />
            <Text variant="caption" style={{ color: palette.leaf600, fontWeight: "700" }}>
              拍拍想讓每個人都安心
            </Text>
          </View>
          <Button title="好" onPress={finish} style={{ marginTop: 18, alignSelf: "stretch" }} />
        </Animated.View>
      )}
    </Sheet>
  );
});

function MenuRow({ icon: Icon, label, onPress, danger }: { icon: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>; label: string; onPress: () => void; danger?: boolean }) {
  const { c } = useTheme();
  return (
    <PressableScale haptic="select" scaleTo={0.98} onPress={onPress} style={styles.row} accessibilityLabel={label}>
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
