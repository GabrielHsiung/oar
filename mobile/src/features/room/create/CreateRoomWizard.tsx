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
import { BackHandler, Keyboard, StyleSheet, View, useWindowDimensions, Switch } from "react-native";
import { router, type Href } from "expo-router";
import { Image } from "expo-image";
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { KeyboardAwareScrollView, KeyboardStickyView, type KeyboardAwareScrollViewRef } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, ImagePlus, X } from "lucide-react-native";
import { addDays, todayKey } from "@paipai/core/dates";
import { canJoinAnotherRoom } from "@paipai/core/plans";
import { getRoom } from "@paipai/core/selectors";
import type { CoverKey, GoalMode } from "@paipai/core/types";
import { selectState, useActions, useData } from "@/data/store";
import { haptics } from "@/lib/haptics";
import { savePendingPhoto } from "@/lib/photos";
import { palette, radii, shadow, useTheme } from "@/theme";
import { spring } from "@/theme/motion";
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
import { useT } from "@/i18n";
import { usePlan } from "@/features/settings/hooks";
import { PlusLockedSheet } from "../PlusSheets";
import { PublicRulesSheet } from "@/features/social/PublicRulesSheet";

/** 單頁建房：0＝填寫（名稱＋每天做什麼，其他收在「更多設定」），1＝完成 */
const DONE = 1;
const MODES: GoalMode[] = ["total", "per_member", "individual", "none"];

export function CreateRoomWizard() {
  const { tr } = useT();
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

  // 換步驟時回到最上面（上一步捲到下面、這一步內容比較短時，會停在空白處看不到標題）
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [step]);

  const set = (patch: Partial<RoomDraft>) => setD((x) => ({ ...x, ...patch }));
  const problem = stepProblem(step, d);
  const room = roomId && state ? getRoom(state, roomId) : null;

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/rooms" as Href);
  };
  const tryClose = () => {
    if (step < DONE && hasInput(d)) setQuit(true);
    else close();
  };
  const back = () => tryClose();

  // Android 返回鍵（鍵盤開著時系統會先收鍵盤，不會進到這裡）：第 2、3 步＝上一步；第 1 步有輸入＝先問要不要離開；
  // 面板開著時由面板自己的 Modal 處理；其他交給導覽（關掉這個 modal，回到底下的分頁）
  const backRef = useRef<() => boolean>(() => false);
  backRef.current = () => {
    if (quit || limit) return false;
    if (step === 0 && hasInput(d)) {
      Keyboard.dismiss();
      setQuit(true);
      return true;
    }
    return false;
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => backRef.current());
    return () => sub.remove();
  }, []);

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
      else toast(r.ok ? tr("roomCreate.couldntCreateItTryAgain") : r.error);
      return;
    }
    const id = r.roomId;
    // 公開房：建好後再設成公開（已經看過守則、確認是 Plus）
    if (d.isPublic) actions.updateRoomSettings(id, { visibility: "public" });
    if (d.coverUri) {
      const ref = await savePendingPhoto(d.coverUri, id).catch(() => null);
      if (ref) actions.updateRoomSettings(id, { coverPhoto: ref });
    }
    clearDraft();
    setRoomId(id);
    setBusy(false);
    haptics.success();
    setTimeout(() => haptics.heavy(), 300);
    setStep(DONE);
  };

  const next = () => {
    if (problem) {
      haptics.warning();
      toast(problem);
      return;
    }
    haptics.select();
    void create();
  };

  const goRoom = () => {
    if (!roomId) return close();
    router.replace({ pathname: "/room/[roomId]", params: { roomId } } as Href);
  };

  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top + 4 }]} testID={`create-step-${step + 1}`}>
      <View style={styles.top}>
        <PressableScale haptic="light" onPress={back} testID="create-close" accessibilityLabel={tr("common.off")} style={[styles.round, { backgroundColor: c.surface }, shadow("press", c.shadow)]}>
          <X size={22} color={c.text} />
        </PressableScale>
        <View style={{ width: 40 }} />
      </View>

      {step < DONE ? (
        <>
          <KeyboardAwareScrollView ref={scrollRef} bottomOffset={96} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 140 }} showsVerticalScrollIndicator={false}>
            <Text variant="title" style={{ marginTop: 8 }} accessibilityRole="header">
              {tr("roomCreate.newJourney")}
            </Text>
            <StepQuick d={d} set={set} accent={accent} />
          </KeyboardAwareScrollView>
          <KeyboardStickyView offset={{ opened: insets.bottom }} style={[styles.footer, { paddingBottom: insets.bottom + 12, backgroundColor: c.bg }]}>
            <Button title={tr("roomCreate.createJourney")} onPress={next} busy={busy} testID="create-submit" />
          </KeyboardStickyView>
        </>
      ) : (
        <StepDone roomName={room?.name ?? d.name} code={room?.inviteCode ?? ""} cover={room?.cover ?? d.cover} photo={room?.coverPhoto ?? null} onShare={() => room && void shareInvite(room)} onEnter={goRoom} />
      )}

      <ConfirmSheet
        open={quit}
        title={tr("roomCreate.leaveThisJourney")}
        body={tr("roomCreate.yourDraftWillBeSaved")}
        confirm={tr("roomCreate.leaveForNow")}
        cancel={tr("roomCreate.keepGoing")}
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

// 封面格：3 欄，寬度用螢幕寬算好（百分比寬＋aspectRatio 在 Fabric 的換行列裡會算成 0 高，只剩框線）
const COVER_COLS = 3;
const COVER_GAP = 10;
const PAGE_PAD = 20;

/** 單頁：名稱＋範本＋每天做什麼；計算方式、目標、期間、封面收在「更多設定」 */
function StepQuick({ d, set, accent }: StepProps) {
  const { tr } = useT();
  const { c } = useTheme();
  const [more, setMore] = useState(false);
  return (
    <View>
      <Text variant="callout" color="textMuted" style={{ marginTop: 4 }}>
        {tr("roomCreate.quickHint")}
      </Text>
      <View style={styles.chips}>
        {TEMPLATES.map((t) => (
          <Chip
            key={t.id}
            label={`${t.emoji} ${t.label}`}
            on={d.template === t.id}
            accent={accent}
            onPress={() =>
              set({
                template: t.id,
                ...t.apply,
                // 名稱還沒填 → 先帶範本名稱（自訂不帶）
                name: d.name.trim() || t.id === "custom" ? d.name : t.label,
                cover: d.coverUri ? d.cover : (t.apply.cover ?? d.cover),
              })
            }
            testID={`create-template-${t.id}`}
          />
        ))}
      </View>
      <SectionLabel style={{ marginTop: 22 }}>{tr("roomCreate.journeyName")}</SectionLabel>
      <Field value={d.name} onChangeText={(name) => set({ name })} placeholder={tr("roomCreate.eGBibleStudyGroup")} maxLength={NAME_MAX} counter={d.name.length} big returnKeyType="done" accessibilityLabel={tr("roomCreate.journeyName")} testID="create-name" />
      <SectionLabel>{tr("roomCreate.whatEveryDay")}</SectionLabel>
      <Field value={d.mainTitle} onChangeText={(mainTitle) => set({ mainTitle })} placeholder={tr("roomCreate.eGDailyBibleReading")} maxLength={60} accessibilityLabel={tr("roomCreate.mainTaskName")} testID="create-main-title" />
      <Text variant="caption" color="textMuted" style={{ marginTop: 8 }}>
        {tr("roomCreate.defaultsLine", { days: d.period === "open" ? "∞" : d.period === "custom" ? "…" : d.period })}
      </Text>

      <PressableScale haptic="select" onPress={() => setMore((v) => !v)} style={[styles.moreRow, { borderColor: c.line }]} accessibilityRole="button" accessibilityState={{ expanded: more }} testID="create-more">
        <Text variant="callout" style={{ color: accent, fontWeight: "700" }}>
          {more ? tr("roomCreate.lessSettings") : tr("roomCreate.moreSettings")}
        </Text>
      </PressableScale>
      {more && (
        <Animated.View entering={FadeIn.duration(200)}>
          <StepWhat d={d} set={set} accent={accent} />
          <StepGoal d={d} set={set} accent={accent} />
          <StepName d={d} set={set} accent={accent} />
          <PublicRow d={d} set={set} accent={accent} />
        </Animated.View>
      )}
    </View>
  );
}

/** 公開房：Plus；打開前要看完守則（3 秒） */
function PublicRow({ d, set, accent }: StepProps) {
  const { tr } = useT();
  const { c } = useTheme();
  const { isPlus } = usePlan();
  const [lock, setLock] = useState(false);
  const [rules, setRules] = useState(false);
  const toggle = () => {
    if (d.isPublic) return set({ isPublic: false });
    if (!isPlus) return setLock(true);
    setRules(true);
  };
  return (
    <View style={{ marginTop: 26 }}>
      <SectionLabel>{tr("roomCreate.whoCanJoin")}</SectionLabel>
      <PressableScale haptic="select" onPress={toggle} style={[styles.publicRow, { backgroundColor: c.surface, borderColor: d.isPublic ? accent : c.line }]} accessibilityRole="switch" accessibilityState={{ checked: d.isPublic }} testID="create-public">
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">
            {tr("roomSettings.publicRoom")}
            {!isPlus ? " ✨Plus" : ""}
          </Text>
          <Text variant="caption" color="textMuted" style={{ marginTop: 2 }}>
            {d.isPublic ? tr("roomSettings.anyoneCanRequestToJoin") : tr("roomCreate.inviteOnlyHint")}
          </Text>
        </View>
        <Switch value={d.isPublic} onValueChange={toggle} trackColor={{ true: accent, false: c.line }} />
      </PressableScale>
      <PlusLockedSheet open={lock} onClose={() => setLock(false)} title={tr("roomSettings.plusPublicTitle")} line={tr("roomSettings.plusPublicLine")} />
      <PublicRulesSheet open={rules} onClose={() => setRules(false)} mode="owner" onAgree={() => set({ isPublic: true })} />
    </View>
  );
}

function StepName({ d, set, accent }: StepProps) {
  const { tr } = useT();
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const tileW = Math.floor((width - PAGE_PAD * 2 - COVER_GAP * (COVER_COLS - 1)) / COVER_COLS);
  const tileH = Math.round(tileW / 1.4);
  const { isPlus } = usePlan();
  const [lock, setLock] = useState(false);
  const pick = async () => {
    if (!isPlus) return setLock(true);
    const uri = await pickCoverPhoto();
    if (uri) {
      haptics.light();
      set({ coverUri: uri });
    }
  };
  return (
    <View>
      <PlusLockedSheet open={lock} onClose={() => setLock(false)} title={tr("roomSettings.plusPhotoTitle")} line={tr("roomSettings.plusPhotoLine")} />
      <SectionLabel>{tr("roomCreate.cover")}</SectionLabel>
      <View style={styles.covers}>
        {COVER_KEYS.map((k: CoverKey) => {
          const on = !d.coverUri && d.cover === k;
          return (
            <PressableScale key={k} haptic="select" onPress={() => set({ cover: k, coverUri: null })} accessibilityLabel={COVER_LABEL[k]} accessibilityState={{ selected: on }} style={[styles.coverTile, { width: tileW, height: tileH, borderColor: on ? accent : "transparent" }]} testID={`create-cover-${k}`}>
              <CoverIllustration cover={k} iconSize={Math.round(tileH * 0.4)} />
              {on && (
                <View style={[styles.coverCheck, { backgroundColor: accent }]}>
                  <Check size={14} color="#fff" strokeWidth={3} />
                </View>
              )}
            </PressableScale>
          );
        })}
      </View>
      <PressableScale haptic="light" onPress={pick} scaleTo={0.98} style={[styles.photoPick, { backgroundColor: c.surface, borderColor: d.coverUri ? accent : c.line }]} accessibilityLabel={tr("roomCreate.chooseACoverFromYour")} testID="create-cover-photo">
        {d.coverUri ? <Image source={{ uri: d.coverUri }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        {!d.coverUri && (
          <>
            <ImagePlus size={22} color={c.textMuted} />
            <Text variant="callout" color="textMuted">
              {tr("roomCreate.orPickOneFromYour")}
            </Text>
          </>
        )}
      </PressableScale>
    </View>
  );
}

/** 數量（自訂單位）和里程碑清單是 Plus；打勾和計時免費 */
const PLUS_KINDS: string[] = ["quantity", "checklist"];

function StepWhat({ d, set, accent }: StepProps) {
  const { tr } = useT();
  const { c } = useTheme();
  const { isPlus } = usePlan();
  const [locked, setLocked] = useState(false);
  return (
    <View>
      <PlusLockedSheet open={locked} onClose={() => setLocked(false)} title={tr("roomCreate.plusKindTitle")} line={tr("roomCreate.plusKindLine")} />
      {(
        <Animated.View>
          <SectionLabel>{tr("roomCreate.howItsCounted")}</SectionLabel>
          <View style={styles.templates}>
            {MAIN_KINDS.map((k) => (
              <OptionCard
                key={k.kind}
                title={k.label}
                hint={k.hint}
                emoji={k.emoji}
                on={d.mainKind === k.kind}
                accent={accent}
                locked={PLUS_KINDS.includes(k.kind) && !isPlus}
                onPress={() =>
                  PLUS_KINDS.includes(k.kind) && !isPlus
                    ? setLocked(true)
                    : set({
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
              <SectionLabel>{tr("roomCreate.unit")}</SectionLabel>
              <View style={styles.chips}>
                {[tr("roomCreate.chapters"), tr("roomCreate.pages"), tr("roomCreate.questions"), tr("roomCreate.km"), tr("roomCreate.cups")].map((u) => (
                  <Chip key={u} label={u} on={d.unit === u} accent={accent} onPress={() => set({ unit: u })} />
                ))}
              </View>
              <View style={{ marginTop: 10 }}>
                <Field value={d.unit} onChangeText={(unit) => set({ unit })} placeholder={tr("roomCreate.orTypeYourOwn")} maxLength={10} accessibilityLabel={tr("roomCreate.unit")} />
              </View>
            </>
          )}
          {d.mainKind === "checklist" && (
            <>
              <SectionLabel>{tr("roomCreate.milestonesOnePerLine")}</SectionLabel>
              <View style={{ gap: 8 }}>
                {d.milestones.map((m, i) => (
                  <Field
                    key={i}
                    value={m}
                    onChangeText={(v) => set({ milestones: d.milestones.map((x, j) => (j === i ? v : x)) })}
                    placeholder={[tr("roomCreate.chooseADirection"), tr("roomCreate.halfwayThere"), tr("roomCreate.allDone")][i] ?? tr("roomCreate.nextMilestone")}
                    maxLength={100}
                    accessibilityLabel={tr("roomCreate.milestone", { v: i + 1 })}
                  />
                ))}
                {d.milestones.length < 12 && (
                  <PressableScale haptic="light" onPress={() => set({ milestones: [...d.milestones, ""] })} style={[styles.addRow, { borderColor: c.line }]} accessibilityLabel={tr("roomCreate.addAnotherMilestone")}>
                    <Text variant="callout" style={{ color: accent, fontWeight: "700" }}>
                      {tr("roomCreate.addAnother")}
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
  const { tr } = useT();
  const unit = unitOf(d);
  const modes = d.mainKind === "checklist" ? (["total", "none"] as GoalMode[]) : MODES;
  const today = todayKey();
  return (
    <View>
      <SectionLabel style={{ marginTop: 16 }}>{tr("roomCreate.howYoullDoItTogether")}</SectionLabel>
      <View style={{ gap: 8 }}>
        {modes.map((m) => (
          <OptionCard key={m} title={GOAL_MODE_INFO[m].label} hint={GOAL_MODE_INFO[m].hint} emoji={GOAL_MODE_INFO[m].emoji} on={d.goalMode === m} accent={accent} onPress={() => set({ goalMode: m })} />
        ))}
      </View>

      {needsGoalTarget(d) && (
        <Animated.View entering={FadeIn.duration(200)}>
          <SectionLabel>{d.goalMode === "per_member" ? tr("roomCreate.goalPerPerson") : tr("roomCreate.sharedGoal")}</SectionLabel>
          <View style={styles.inline}>
            <View style={{ width: 120 }}>
              <Field value={d.goalTarget} onChangeText={(v) => set({ goalTarget: v.replace(/[^0-9.]/g, "") })} keyboardType="decimal-pad" placeholder={tr("roomCreate.goalAuto")} style={{ textAlign: "center", fontWeight: "800", fontSize: 20 }} accessibilityLabel={tr("roomCreate.goal")} />
            </View>
            <Text variant="bodyStrong" color="textMuted">
              {d.mainKind === "time" ? tr("common.hr") : unit}
            </Text>
          </View>
        </Animated.View>
      )}

      {needsDaily(d) && (
        <>
          <SectionLabel>{tr("roomCreate.dailyGoal")}</SectionLabel>
          <View style={styles.inline}>
            <View style={{ width: 120 }}>
              <Field value={d.daily} onChangeText={(v) => set({ daily: v.replace(/[^0-9.]/g, "") })} keyboardType="decimal-pad" placeholder="0" style={{ textAlign: "center", fontWeight: "800", fontSize: 20 }} accessibilityLabel={tr("roomCreate.dailyGoal")} />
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

      <SectionLabel>{tr("roomCreate.timeframe")}</SectionLabel>
      <View style={styles.chips}>
        {([7, 21, 30] as const).map((n) => (
          <Chip key={n} label={tr("roomCreate.days", { n })} on={d.period === n} accent={accent} onPress={() => set({ period: n })} />
        ))}
        <Chip label={tr("common.custom")} on={d.period === "custom"} accent={accent} onPress={() => set({ period: "custom", endDate: d.endDate < today ? addDays(today, 29) : d.endDate })} />
        <Chip label={tr("roomCreate.noEndDate")} on={d.period === "open"} accent={accent} onPress={() => set({ period: "open" })} />
      </View>
      {d.period === "custom" && (
        <Animated.View entering={FadeIn.duration(200)} style={{ marginTop: 10 }}>
          <Text variant="caption" color="textMuted" style={{ marginBottom: 6 }}>
            {tr("roomCreate.whenDoYouReachThe")}
          </Text>
          <DatePickRow value={d.endDate} onChange={(endDate) => set({ endDate })} from={today} to={addDays(today, 364)} accent={accent} />
        </Animated.View>
      )}
    </View>
  );
}

function StepDone({ roomName, code, cover, photo, onShare, onEnter }: { roomName: string; code: string; cover: CoverKey; photo: string | null; onShare: () => void; onEnter: () => void }) {
  const { tr } = useT();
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
        {tr("roomCreate.yourJourneyIsReady")}
      </Text>
      <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 4 }}>
        {tr("roomCreate.giveFriendsTheInviteCode")}
      </Text>
      <View style={styles.codeRow} accessibilityLabel={tr("roomCreate.inviteCode", { join: code.split("").join(" ") })}>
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
        <Button title={tr("roomCreate.shareInviteLink")} onPress={onShare} testID="create-share" />
        <Button title={tr("common.goToRoom")} variant="secondary" onPress={onEnter} testID="create-enter-room" />
      </View>
      <Confetti key={confettiKey} />
    </View>
  );
}

const styles = StyleSheet.create({
  publicRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 16, borderWidth: 1.5 },
  moreRow: { marginTop: 22, paddingVertical: 14, alignItems: "center", borderRadius: 14, borderWidth: 1, borderStyle: "dashed" },
  root: { flex: 1 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, height: 52 },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  dots: { flexDirection: "row", gap: 6, alignItems: "center" },
  dot: { height: 8, borderRadius: 4 },
  covers: { flexDirection: "row", flexWrap: "wrap", gap: COVER_GAP },
  coverTile: { borderRadius: 14, borderWidth: 3, overflow: "hidden" },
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
