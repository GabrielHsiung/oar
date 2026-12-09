/**
 * 建房精靈 `/room/new`（modal，RN-UX §6.6）：4 步
 *   1 叫什麼？（房名 20 字＋封面：6 個插畫＋相簿）
 *   2 一起做什麼？（範本：讀經／運動／讀書／早起／自訂 → 帶入主任務；可改名字與類型）
 *   3 目標與期間（目標模式 4 選 1、期間 7／21／30 天／自訂／不設期限、每日目標）
 *   4 完成！（拍立得掉下來＋彩帶＋邀請碼大字＋分享邀請連結＋進房間）
 * 頂部 4 個點（目前那步拉長成膠囊，spring.snappy）；左上返回、右上關閉（有輸入時先確認，草稿留著）。
 * 超過免費方案房間數：第 4 步前跳 RoomLimitSheet。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { router, type Href } from "expo-router";
import { Image } from "expo-image";
import Animated, { FadeIn, FadeInRight, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, ChevronLeft, ImagePlus, X } from "lucide-react-native";
import { addDays, todayKey } from "@paipai/core/dates";
import { canJoinAnotherRoom } from "@paipai/core/plans";
import { getRoom } from "@paipai/core/selectors";
import type { CoverKey, GoalMode } from "@paipai/core/types";
import { selectState, useActions, useData } from "@/data/store";
import { haptics } from "@/lib/haptics";
import { savePendingPhoto } from "@/lib/photos";
import { palette, radii, shadow, useTheme } from "@/theme";
import { spring, springOrTiming } from "@/theme/motion";
import { Button } from "@/ui/Button";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { ConfirmSheet } from "../ConfirmSheet";
import { COVER_KEYS, COVER_LABEL, CoverArt, CoverIllustration } from "../CoverArt";
import { pickCoverPhoto } from "../coverPhoto";
import { Chip, DatePickRow, Field, OptionCard, SectionLabel } from "../form";
import { shareInvite } from "../invite";
import { GOAL_MODE_INFO } from "../labels";
import { Confetti } from "../motion";
import { isRoomLimitError, RoomLimitSheet } from "../PlusSheets";
import { clearDraft, emptyDraft, hasInput, loadDraft, MAIN_KINDS, NAME_MAX, needsDaily, needsGoalTarget, saveDraft, stepProblem, TEMPLATES, toCreateInput, unitOf, type RoomDraft } from "./draft";

const STEP_TITLES = ["叫什麼？", "一起做什麼？", "目標與期間", "完成！"];
const MODES: GoalMode[] = ["total", "per_member", "individual", "none"];

function Dot({ on, done, accent }: { on: boolean; done: boolean; accent: string }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const w = useSharedValue(on ? 26 : 8);
  useEffect(() => {
    w.value = springOrTiming(on ? 26 : 8, spring.snappy, reduce);
  }, [on, reduce, w]);
  const style = useAnimatedStyle(() => ({ width: w.value }));
  return <Animated.View style={[styles.dot, { backgroundColor: on || done ? accent : c.line }, style]} />;
}

export function CreateRoomWizard() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const actions = useActions();
  const toast = useToast();
  const state = useData(selectState);
  const [d, setD] = useState<RoomDraft>(() => loadDraft() ?? emptyDraft());
  const [step, setStep] = useState(0);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [quit, setQuit] = useState(false);
  const [limit, setLimit] = useState(false);
  const [busy, setBusy] = useState(false);
  const accent = palette.sea500;

  useEffect(() => {
    if (!roomId) saveDraft(d);
  }, [d, roomId]);

  const set = (patch: Partial<RoomDraft>) => setD((x) => ({ ...x, ...patch }));
  const problem = stepProblem(step, d);
  const room = roomId && state ? getRoom(state, roomId) : null;

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/rooms" as Href);
  };
  const tryClose = () => {
    if (step < 3 && hasInput(d)) setQuit(true);
    else close();
  };
  const back = () => {
    if (step === 0 || step === 3) return tryClose();
    haptics.select();
    setStep((s) => s - 1);
  };

  const create = async () => {
    if (!state) return;
    if (!canJoinAnotherRoom(state).ok) {
      haptics.warning();
      setLimit(true);
      return;
    }
    setBusy(true);
    const r = actions.createRoom(toCreateInput(d));
    if (!r.ok || !r.roomId) {
      setBusy(false);
      haptics.warning();
      if (!r.ok && isRoomLimitError(r.error)) setLimit(true);
      else toast(r.ok ? "沒有建立成功，再試一次" : r.error);
      return;
    }
    const id = r.roomId;
    if (d.coverUri) {
      const ref = await savePendingPhoto(d.coverUri, id).catch(() => null);
      if (ref) actions.updateRoomSettings(id, { coverPhoto: ref });
    }
    clearDraft();
    setRoomId(id);
    setBusy(false);
    haptics.success();
    setTimeout(() => haptics.heavy(), 300);
    setStep(3);
  };

  const next = () => {
    if (problem) {
      haptics.warning();
      toast(problem);
      return;
    }
    haptics.select();
    if (step === 2) void create();
    else setStep((s) => s + 1);
  };

  const goRoom = () => {
    if (!roomId) return close();
    router.replace({ pathname: "/room/[roomId]", params: { roomId } } as Href);
  };

  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top + 4 }]}>
      <View style={styles.top}>
        <PressableScale haptic="light" onPress={back} accessibilityLabel={step === 0 || step === 3 ? "關閉" : "上一步"} style={[styles.round, { backgroundColor: c.surface }, shadow("press", c.shadow)]}>
          {step === 0 || step === 3 ? <X size={22} color={c.text} /> : <ChevronLeft size={24} color={c.text} />}
        </PressableScale>
        <View style={styles.dots} accessibilityLabel={`第 ${step + 1} 步，共 4 步`}>
          {[0, 1, 2, 3].map((i) => (
            <Dot key={i} on={i === step} done={i < step} accent={accent} />
          ))}
        </View>
        {step > 0 && step < 3 ? (
          <PressableScale haptic="light" onPress={tryClose} accessibilityLabel="關閉" style={[styles.round, { backgroundColor: c.surface }, shadow("press", c.shadow)]}>
            <X size={22} color={c.text} />
          </PressableScale>
        ) : (
          <View style={{ width: 40 }} />
        )}
      </View>

      {step < 3 ? (
        <>
          <KeyboardAwareScrollView bottomOffset={96} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 140 }} showsVerticalScrollIndicator={false}>
            <Animated.View key={step} entering={FadeInRight.duration(240)}>
              <Text variant="title" style={{ marginTop: 8 }} accessibilityRole="header">
                {STEP_TITLES[step]}
              </Text>
              {step === 0 && <StepName d={d} set={set} accent={accent} />}
              {step === 1 && <StepWhat d={d} set={set} accent={accent} />}
              {step === 2 && <StepGoal d={d} set={set} accent={accent} />}
            </Animated.View>
          </KeyboardAwareScrollView>
          <KeyboardStickyView offset={{ opened: insets.bottom }} style={[styles.footer, { paddingBottom: insets.bottom + 12, backgroundColor: c.bg }]}>
            <Button title={step === 2 ? "建立旅程 ✨" : "下一步"} onPress={next} busy={busy} />
          </KeyboardStickyView>
        </>
      ) : (
        <StepDone roomName={room?.name ?? d.name} code={room?.inviteCode ?? ""} cover={room?.cover ?? d.cover} photo={room?.coverPhoto ?? null} onShare={() => room && void shareInvite(room)} onEnter={goRoom} />
      )}

      <ConfirmSheet
        open={quit}
        title="要放棄這個旅程嗎？"
        body="草稿會留著，下次打開會接著寫。"
        confirm="先離開"
        cancel="繼續寫"
        onClose={() => setQuit(false)}
        onConfirm={() => {
          setQuit(false);
          close();
        }}
      />
      <RoomLimitSheet open={limit} onClose={() => setLimit(false)} onArchive={() => router.dismissTo("/rooms" as Href)} />
    </View>
  );
}

type StepProps = { d: RoomDraft; set: (p: Partial<RoomDraft>) => void; accent: string };

function StepName({ d, set, accent }: StepProps) {
  const { c } = useTheme();
  const pick = async () => {
    const uri = await pickCoverPhoto();
    if (uri) {
      haptics.light();
      set({ coverUri: uri });
    }
  };
  return (
    <View>
      <Text variant="callout" color="textMuted" style={{ marginTop: 4 }}>
        取一個大家一看就懂的名字
      </Text>
      <View style={{ marginTop: 16 }}>
        <Field value={d.name} onChangeText={(name) => set({ name })} placeholder="例如：讀經小組" maxLength={NAME_MAX} counter={d.name.length} big autoFocus returnKeyType="done" accessibilityLabel="旅程名稱" />
      </View>
      <SectionLabel style={{ marginTop: 28 }}>封面</SectionLabel>
      <View style={styles.covers}>
        {COVER_KEYS.map((k: CoverKey) => {
          const on = !d.coverUri && d.cover === k;
          return (
            <PressableScale key={k} haptic="select" onPress={() => set({ cover: k, coverUri: null })} accessibilityLabel={COVER_LABEL[k]} accessibilityState={{ selected: on }} style={[styles.coverTile, { borderColor: on ? accent : "transparent" }]}>
              <CoverIllustration cover={k} iconSize={28} />
              {on && (
                <View style={[styles.coverCheck, { backgroundColor: accent }]}>
                  <Check size={14} color="#fff" strokeWidth={3} />
                </View>
              )}
            </PressableScale>
          );
        })}
      </View>
      <PressableScale haptic="light" onPress={pick} scaleTo={0.98} style={[styles.photoPick, { backgroundColor: c.surface, borderColor: d.coverUri ? accent : c.line }]} accessibilityLabel="從相簿選封面">
        {d.coverUri ? <Image source={{ uri: d.coverUri }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        {!d.coverUri && (
          <>
            <ImagePlus size={22} color={c.textMuted} />
            <Text variant="callout" color="textMuted">
              或從相簿選一張
            </Text>
          </>
        )}
      </PressableScale>
    </View>
  );
}

function StepWhat({ d, set, accent }: StepProps) {
  const { c } = useTheme();
  return (
    <View>
      <Text variant="callout" color="textMuted" style={{ marginTop: 4 }}>
        選一個範本，之後都可以改
      </Text>
      <View style={styles.templates}>
        {TEMPLATES.map((t) => (
          <OptionCard
            key={t.id}
            title={t.label}
            hint={t.line}
            emoji={t.emoji}
            on={d.template === t.id}
            accent={accent}
            onPress={() => set({ template: t.id, ...t.apply, cover: d.coverUri ? d.cover : (t.apply.cover ?? d.cover) })}
            style={t.id === "custom" ? { width: "100%" } : styles.half}
          />
        ))}
      </View>
      {d.template && (
        <Animated.View entering={FadeIn.duration(200)}>
          <SectionLabel style={{ marginTop: 26 }}>主要任務</SectionLabel>
          <Field value={d.mainTitle} onChangeText={(mainTitle) => set({ mainTitle })} placeholder="例如：每日讀經" maxLength={60} accessibilityLabel="主要任務名稱" />
          <SectionLabel>怎麼算</SectionLabel>
          <View style={styles.templates}>
            {MAIN_KINDS.map((k) => (
              <OptionCard
                key={k.kind}
                title={k.label}
                hint={k.hint}
                emoji={k.emoji}
                on={d.mainKind === k.kind}
                accent={accent}
                onPress={() =>
                  set({
                    mainKind: k.kind,
                    daily: k.kind === "time" ? "30" : k.kind === "quantity" ? "1" : "1",
                    goalMode: k.kind === "checklist" ? "total" : d.goalMode,
                  })
                }
                style={styles.half}
              />
            ))}
          </View>
          {d.mainKind === "quantity" && (
            <>
              <SectionLabel>單位</SectionLabel>
              <View style={styles.chips}>
                {["章", "頁", "題", "公里", "杯"].map((u) => (
                  <Chip key={u} label={u} on={d.unit === u} accent={accent} onPress={() => set({ unit: u })} />
                ))}
              </View>
              <View style={{ marginTop: 10 }}>
                <Field value={d.unit} onChangeText={(unit) => set({ unit })} placeholder="或自己寫" maxLength={10} accessibilityLabel="單位" />
              </View>
            </>
          )}
          {d.mainKind === "checklist" && (
            <>
              <SectionLabel>里程碑（一行一個）</SectionLabel>
              <View style={{ gap: 8 }}>
                {d.milestones.map((m, i) => (
                  <Field
                    key={i}
                    value={m}
                    onChangeText={(v) => set({ milestones: d.milestones.map((x, j) => (j === i ? v : x)) })}
                    placeholder={["決定方向", "完成一半", "大功告成"][i] ?? "下一個里程碑"}
                    maxLength={100}
                    accessibilityLabel={`里程碑 ${i + 1}`}
                  />
                ))}
                {d.milestones.length < 12 && (
                  <PressableScale haptic="light" onPress={() => set({ milestones: [...d.milestones, ""] })} style={[styles.addRow, { borderColor: c.line }]} accessibilityLabel="再加一個里程碑">
                    <Text variant="callout" style={{ color: accent, fontWeight: "700" }}>
                      ＋ 再加一個
                    </Text>
                  </PressableScale>
                )}
              </View>
            </>
          )}
        </Animated.View>
      )}
    </View>
  );
}

function StepGoal({ d, set, accent }: StepProps) {
  const unit = unitOf(d);
  const modes = d.mainKind === "checklist" ? (["total", "none"] as GoalMode[]) : MODES;
  const today = todayKey();
  return (
    <View>
      <SectionLabel style={{ marginTop: 16 }}>大家怎麼一起</SectionLabel>
      <View style={{ gap: 8 }}>
        {modes.map((m) => (
          <OptionCard key={m} title={GOAL_MODE_INFO[m].label} hint={GOAL_MODE_INFO[m].hint} emoji={GOAL_MODE_INFO[m].emoji} on={d.goalMode === m} accent={accent} onPress={() => set({ goalMode: m })} />
        ))}
      </View>

      {needsGoalTarget(d) && (
        <Animated.View entering={FadeIn.duration(200)}>
          <SectionLabel>{d.goalMode === "per_member" ? "每人的目標" : "共同目標"}</SectionLabel>
          <View style={styles.inline}>
            <View style={{ width: 120 }}>
              <Field value={d.goalTarget} onChangeText={(v) => set({ goalTarget: v.replace(/[^0-9.]/g, "") })} keyboardType="decimal-pad" placeholder="0" style={{ textAlign: "center", fontWeight: "800", fontSize: 20 }} accessibilityLabel="目標" />
            </View>
            <Text variant="bodyStrong" color="textMuted">
              {d.mainKind === "time" ? "小時" : unit}
            </Text>
          </View>
        </Animated.View>
      )}

      {needsDaily(d) && (
        <>
          <SectionLabel>每天的目標</SectionLabel>
          <View style={styles.inline}>
            <View style={{ width: 120 }}>
              <Field value={d.daily} onChangeText={(v) => set({ daily: v.replace(/[^0-9.]/g, "") })} keyboardType="decimal-pad" placeholder="0" style={{ textAlign: "center", fontWeight: "800", fontSize: 20 }} accessibilityLabel="每天的目標" />
            </View>
            <Text variant="bodyStrong" color="textMuted">
              {unit}
            </Text>
            {d.mainKind === "time" && (
              <View style={styles.chips}>
                {["15", "30", "60"].map((m) => (
                  <Chip key={m} label={m} on={d.daily === m} accent={accent} onPress={() => set({ daily: m })} style={{ paddingHorizontal: 12 }} />
                ))}
              </View>
            )}
          </View>
        </>
      )}

      <SectionLabel>期間</SectionLabel>
      <View style={styles.chips}>
        {([7, 21, 30] as const).map((n) => (
          <Chip key={n} label={`${n} 天`} on={d.period === n} accent={accent} onPress={() => set({ period: n })} />
        ))}
        <Chip label="自訂" on={d.period === "custom"} accent={accent} onPress={() => set({ period: "custom", endDate: d.endDate < today ? addDays(today, 29) : d.endDate })} />
        <Chip label="不設期限" on={d.period === "open"} accent={accent} onPress={() => set({ period: "open" })} />
      </View>
      {d.period === "custom" && (
        <Animated.View entering={FadeIn.duration(200)} style={{ marginTop: 10 }}>
          <Text variant="caption" color="textMuted" style={{ marginBottom: 6 }}>
            哪一天抵達終點？
          </Text>
          <DatePickRow value={d.endDate} onChange={(endDate) => set({ endDate })} from={today} to={addDays(today, 364)} accent={accent} />
        </Animated.View>
      )}
    </View>
  );
}

function StepDone({ roomName, code, cover, photo, onShare, onEnter }: { roomName: string; code: string; cover: CoverKey; photo: string | null; onShare: () => void; onEnter: () => void }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const y = useSharedValue(reduce ? 0 : -320);
  const r = useSharedValue(reduce ? -2 : -10);
  useEffect(() => {
    if (reduce) return;
    y.value = withSpring(0, spring.bouncy);
    r.value = withSpring(-2, spring.bouncy);
  }, [reduce, r, y]);
  const drop = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { rotate: `${r.value}deg` }] }));
  const confettiKey = useRef(Date.now()).current;
  const codeChars = useMemo(() => code.split(""), [code]);

  return (
    <View style={[styles.done, { paddingBottom: insets.bottom + 16 }]}>
      <Animated.View style={[styles.polaroid, { backgroundColor: c.paper }, shadow("float", c.shadow), drop]}>
        <View style={styles.polaroidPhoto}>
          <CoverArt cover={cover} photo={photo} iconSize={56} />
        </View>
        <Text variant="headline" align="center" numberOfLines={1} style={{ marginTop: 12 }}>
          {roomName}
        </Text>
      </Animated.View>
      <Text variant="title" align="center" style={{ marginTop: 26 }}>
        旅程建好了 🎉
      </Text>
      <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 4 }}>
        把邀請碼給朋友，一起出發吧
      </Text>
      <View style={styles.codeRow} accessibilityLabel={`邀請碼 ${code.split("").join(" ")}`}>
        {codeChars.map((ch, i) => (
          <View key={i} style={[styles.codeBox, { backgroundColor: c.surface }, shadow("press", c.shadow)]}>
            <Text tabular style={{ fontSize: 26, fontWeight: "800", color: palette.sea600 }}>
              {ch}
            </Text>
          </View>
        ))}
      </View>
      <View style={{ flex: 1 }} />
      <View style={{ gap: 10, alignSelf: "stretch" }}>
        <Button title="分享邀請連結" onPress={onShare} />
        <Button title="進房間" variant="secondary" onPress={onEnter} />
      </View>
      <Confetti key={confettiKey} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, height: 52 },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  dots: { flexDirection: "row", gap: 6, alignItems: "center" },
  dot: { height: 8, borderRadius: 4 },
  covers: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  coverTile: { width: "31%", aspectRatio: 1.4, borderRadius: 14, borderWidth: 3, overflow: "hidden" },
  coverCheck: { position: "absolute", right: 6, top: 6, width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  photoPick: { marginTop: 12, height: 96, borderRadius: radii.lg, borderWidth: 1.5, borderStyle: "dashed", alignItems: "center", justifyContent: "center", gap: 4, overflow: "hidden" },
  templates: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 },
  half: { flexBasis: "48%", flexGrow: 1 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  inline: { flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" },
  addRow: { height: 48, borderRadius: radii.lg, borderWidth: 1.5, borderStyle: "dashed", alignItems: "center", justifyContent: "center" },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 10 },
  done: { flex: 1, alignItems: "center", paddingHorizontal: 24, paddingTop: 24 },
  polaroid: { width: 230, padding: 10, paddingBottom: 16, borderRadius: 8 },
  polaroidPhoto: { height: 190, borderRadius: 4, overflow: "hidden" },
  codeRow: { flexDirection: "row", gap: 8, marginTop: 20 },
  codeBox: { width: 44, height: 56, borderRadius: radii.md, alignItems: "center", justifyContent: "center" },
});
