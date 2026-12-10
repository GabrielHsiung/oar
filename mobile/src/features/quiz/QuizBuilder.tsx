/**
 * 出題 `/room/[roomId]/quiz/new`（只有房主；網頁 QuizBuilder 的原生版）：
 * 標題、說明、截止日（不截止／選一天）、「用本週回顧產生」（加兩題反思題）、題目清單（選擇題／反思題）。
 * 選擇題：2–6 個選項，點左邊圓圈標正確答案；題目可上下移、刪除。
 * 驗證和 core createQuiz 一樣；按過一次「出題」後才顯示錯誤（出錯的那題紅框＋抖一下）。成功 → 直接打開那份的全員結果。
 */
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { router, type Href } from "expo-router";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Animated, { FadeIn, FadeOut, LinearTransition, useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowDown, ArrowUp, Check, Plus, Sparkles, Trash2, X } from "lucide-react-native";
import { addDays, journeyDay, todayKey } from "@paipai/core/dates";
import { getRoom, isAdmin } from "@paipai/core/selectors";
import type { DateKey, QuizQuestionKind } from "@paipai/core/types";
import { selectState, useActions, useData } from "@/data/store";
import { Chip, DatePickRow, Field, SectionLabel } from "@/features/room/form";
import { haptics } from "@/lib/haptics";
import { palette, radii, shadow, space, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { PAGE_HEADER_H, PageHeader } from "@/ui/PageHeader";
import { PressableScale } from "@/ui/PressableScale";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";

interface Draft {
  key: number;
  kind: QuizQuestionKind;
  prompt: string;
  options: string[];
  correctIndex: number | null;
}

let seq = 0;
const blank = (kind: QuizQuestionKind, prompt = ""): Draft => ({ key: ++seq, kind, prompt, options: kind === "choice" ? ["", ""] : [], correctIndex: null });

/** 送出前整理：去掉空白選項，正確答案的位置跟著移動 */
function normalize(q: Draft) {
  if (q.kind === "text") return { kind: q.kind, prompt: q.prompt.trim(), options: [] as string[], correctIndex: null };
  const kept = q.options.map((o, i) => ({ o: o.trim(), i })).filter((x) => x.o);
  const correct = kept.findIndex((x) => x.i === q.correctIndex);
  return { kind: q.kind, prompt: q.prompt.trim(), options: kept.map((x) => x.o), correctIndex: correct >= 0 ? correct : null };
}

function validate(title: string, qs: Draft[]): { index: number | null; message: string } | null {
  const t = title.trim();
  if (!t || t.length > 80) return { index: null, message: "標題要 1–80 個字。" };
  if (!qs.length) return { index: null, message: "至少要一題。" };
  for (const [i, q] of qs.entries()) {
    const n = normalize(q);
    if (!n.prompt) return { index: i, message: `第 ${i + 1} 題還沒寫題目。` };
    if (n.kind === "choice") {
      if (n.options.length < 2) return { index: i, message: `第 ${i + 1} 題至少要兩個選項。` };
      if (n.correctIndex === null) return { index: i, message: `第 ${i + 1} 題請點選正確答案。` };
    }
  }
  return null;
}

export function QuizBuilder({ roomId }: { roomId: string }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const state = useData(selectState);
  const actions = useActions();
  const toast = useToast();
  const room = state ? getRoom(state, roomId) : undefined;
  const admin = !!state && isAdmin(state, roomId);
  const weekNo = room ? Math.max(1, Math.ceil(journeyDay(room.startDate, room.endDate) / 7)) : 1;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [closesOn, setClosesOn] = useState<DateKey | null>(null);
  const [questions, setQuestions] = useState<Draft[]>(() => [blank("choice")]);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const error = showErrors ? validate(title, questions) : null;
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });
  const back = `/room/${roomId}`;

  const update = (key: number, patch: Partial<Draft>) => setQuestions((qs) => qs.map((q) => (q.key === key ? { ...q, ...patch } : q)));
  const move = (i: number, d: -1 | 1) =>
    setQuestions((qs) => {
      const j = i + d;
      if (j < 0 || j >= qs.length) return qs;
      const next = [...qs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const remove = (key: number) => setQuestions((qs) => qs.filter((q) => q.key !== key));
  const add = (kind: QuizQuestionKind) => {
    haptics.light();
    setQuestions((qs) => [...qs, blank(kind)]);
  };

  const applyTemplate = () => {
    haptics.light();
    if (!title.trim()) setTitle(`第 ${weekNo} 週回顧`);
    if (!description.trim()) setDescription("花兩分鐘，回頭看看這一週。");
    setQuestions((qs) => [...qs.filter((q) => q.prompt.trim() || q.options.some((o) => o.trim())), blank("text", "這週最有感的一件事是什麼？"), blank("text", "下週想調整什麼？")]);
    toast("已加入兩題反思題");
  };

  const submit = () => {
    const v = validate(title, questions);
    setShowErrors(true);
    if (v) {
      haptics.warning();
      toast(v.message);
      return;
    }
    setSaving(true);
    const r = actions.createQuiz({ roomId, title: title.trim(), description: description.trim(), closesOn, questions: questions.map(normalize) });
    if (!r.ok) {
      setSaving(false);
      haptics.warning();
      toast(r.error);
      return;
    }
    haptics.success();
    toast("出好了！夥伴會收到通知");
    if (r.quizId) router.replace({ pathname: "/room/[roomId]/quiz/[quizId]", params: { roomId, quizId: r.quizId } } as Href);
    else router.back();
  };

  const today = todayKey();
  const dateRange = useMemo(() => ({ from: today, to: addDays(today, 60) }), [today]);

  return (
    <Screen edges={[]}>
      <KeyboardAwareScrollView
        onScroll={onScroll as never}
        scrollEventThrottle={16}
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + PAGE_HEADER_H, paddingBottom: insets.bottom + 40, paddingHorizontal: space.md }}
      >
        {state && !admin ? (
          <Animated.View entering={FadeIn.duration(dur.slow)} style={styles.center}>
            <Mascot mood="wave" size={110} />
            <Text variant="headline" style={{ marginTop: 14 }}>
              出題是房主的小任務
            </Text>
            <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 6 }}>
              想到好問題的話，在聊天室跟房主說一聲，下次就能一起回顧！
            </Text>
            <Button title="回到房間" variant="secondary" onPress={() => router.replace(back as Href)} style={{ marginTop: 20, alignSelf: "stretch" }} />
          </Animated.View>
        ) : (
          <View>
            <Text variant="title" accessibilityRole="header" style={{ paddingHorizontal: 4 }}>
              出一份小回顧
            </Text>
            {!!room && (
              <Text variant="callout" color="textMuted" style={{ paddingHorizontal: 4, marginTop: 2 }}>
                {room.name}・選擇題或反思題都可以
              </Text>
            )}

            <View style={[styles.card, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
              <SectionLabel style={{ marginTop: 0 }}>標題</SectionLabel>
              <Field value={title} onChangeText={setTitle} maxLength={80} placeholder="例如：第二週回顧" invalid={!!error && error.index === null && !title.trim()} accessibilityLabel="標題" />
              <SectionLabel>說明（選填）</SectionLabel>
              <Field value={description} onChangeText={setDescription} maxLength={500} multiline placeholder="想一起回顧什麼？" accessibilityLabel="說明" style={{ minHeight: 72 }} />
              <SectionLabel>截止日</SectionLabel>
              <View style={styles.row}>
                <Chip label="不截止" on={closesOn === null} onPress={() => setClosesOn(null)} />
                <Chip label="選一天" on={closesOn !== null} onPress={() => setClosesOn((d) => d ?? addDays(today, 7))} />
              </View>
              {closesOn !== null && (
                <Animated.View entering={FadeIn.duration(dur.fast)} exiting={FadeOut.duration(dur.instant)} style={{ marginTop: 10 }}>
                  <DatePickRow value={closesOn} onChange={setClosesOn} from={dateRange.from} to={dateRange.to} />
                  <Text variant="micro" color="textFaint" style={{ marginTop: 6, fontWeight: "500" }}>
                    過了這天就不能再作答
                  </Text>
                </Animated.View>
              )}
            </View>

            <PressableScale haptic={false} scaleTo={0.98} onPress={applyTemplate} style={[styles.template, { backgroundColor: palette.coral100 }]} accessibilityLabel="用本週回顧產生，加入兩題反思題">
              <View style={[styles.templateIcon, { backgroundColor: palette.coral400 }]}>
                <Sparkles size={20} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" style={{ fontSize: 15 }}>
                  用本週回顧產生
                </Text>
                <Text variant="caption" color="textMuted">
                  加入兩題反思題：最有感的事、下週想調整的地方
                </Text>
              </View>
            </PressableScale>

            <View style={{ gap: 12, marginTop: 14 }}>
              {questions.map((q, i) => (
                <Animated.View key={q.key} entering={FadeIn.duration(dur.base)} exiting={FadeOut.duration(dur.fast)} layout={LinearTransition.duration(dur.base)}>
                  <QuestionEditor q={q} index={i} count={questions.length} invalid={error?.index === i} onChange={(p) => update(q.key, p)} onMove={(d) => move(i, d)} onRemove={() => remove(q.key)} />
                </Animated.View>
              ))}
            </View>

            <Animated.View layout={LinearTransition.duration(dur.base)} style={styles.addRow}>
              <AddButton emoji="📝" label="＋ 選擇題" onPress={() => add("choice")} />
              <AddButton emoji="💭" label="＋ 反思題" onPress={() => add("text")} />
            </Animated.View>

            {!!error && (
              <Text variant="callout" style={{ color: c.danger, marginTop: 14, paddingHorizontal: 4 }} accessibilityLiveRegion="polite">
                {error.message}
              </Text>
            )}
            <Button title={`出題（${questions.length} 題）`} icon={<Check size={20} color="#fff" />} busy={saving} onPress={submit} style={{ marginTop: 16 }} />
          </View>
        )}
      </KeyboardAwareScrollView>
      <PageHeader title="出一份小回顧" y={y} fallback={back} threshold={50} />
    </Screen>
  );
}

function AddButton({ emoji, label, onPress }: { emoji: string; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <PressableScale haptic={false} scaleTo={0.96} onPress={onPress} style={[styles.add, { backgroundColor: c.surface }, shadow("card", c.shadow)]} accessibilityLabel={label}>
      <Text style={{ fontSize: 24 }}>{emoji}</Text>
      <Text variant="callout" style={{ fontWeight: "700" }}>
        {label}
      </Text>
    </PressableScale>
  );
}

function QuestionEditor({
  q,
  index,
  count,
  invalid,
  onChange,
  onMove,
  onRemove,
}: {
  q: Draft;
  index: number;
  count: number;
  invalid: boolean;
  onChange: (p: Partial<Draft>) => void;
  onMove: (d: -1 | 1) => void;
  onRemove: () => void;
}) {
  const { c } = useTheme();
  const choice = q.kind === "choice";
  const setOption = (i: number, v: string) => onChange({ options: q.options.map((o, j) => (j === i ? v : o)) });
  const removeOption = (i: number) =>
    onChange({
      options: q.options.filter((_, j) => j !== i),
      correctIndex: q.correctIndex === null || q.correctIndex === i ? null : q.correctIndex > i ? q.correctIndex - 1 : q.correctIndex,
    });
  return (
    <View style={[styles.card, { marginTop: 0, backgroundColor: c.surface, borderWidth: 2, borderColor: invalid ? c.danger : "transparent" }, shadow("card", c.shadow)]}>
      <View style={styles.qHead}>
        <Text style={{ fontSize: 18 }}>{choice ? "📝" : "💭"}</Text>
        <Text variant="callout" style={{ flex: 1, fontWeight: "700" }}>
          第 {index + 1} 題 · {choice ? "選擇題" : "反思題"}
        </Text>
        <IconBtn label="往上移" disabled={index === 0} onPress={() => onMove(-1)}>
          <ArrowUp size={18} color={c.text} />
        </IconBtn>
        <IconBtn label="往下移" disabled={index === count - 1} onPress={() => onMove(1)}>
          <ArrowDown size={18} color={c.text} />
        </IconBtn>
        <IconBtn label="刪除這題" onPress={onRemove}>
          <Trash2 size={18} color={palette.coral700} />
        </IconBtn>
      </View>
      <Field
        value={q.prompt}
        onChangeText={(v) => onChange({ prompt: v })}
        maxLength={300}
        multiline
        placeholder={choice ? "題目，例如：彼得為什麼往下沉？" : "想問大家什麼？例如：這週最有感的一句話？"}
        accessibilityLabel={`第 ${index + 1} 題題目`}
        style={{ minHeight: 72 }}
      />
      {choice ? (
        <View style={{ gap: 8, marginTop: 12 }}>
          <Text variant="caption" color="textMuted">
            點左邊圓圈標出正確答案
          </Text>
          {q.options.map((o, i) => {
            const correct = q.correctIndex === i;
            return (
              <Animated.View key={i} entering={FadeIn.duration(dur.fast)} layout={LinearTransition.duration(dur.base)} style={styles.optRow}>
                <PressableScale
                  haptic="select"
                  scaleTo={0.9}
                  onPress={() => onChange({ correctIndex: i })}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: correct }}
                  accessibilityLabel={`選項 ${i + 1} 設為正確答案`}
                  style={[styles.correct, { backgroundColor: correct ? palette.leaf500 : c.surfaceMuted, borderColor: correct ? palette.leaf500 : c.line }]}
                >
                  <Check size={20} color={correct ? "#fff" : c.textFaint} strokeWidth={3} />
                </PressableScale>
                <View style={{ flex: 1 }}>
                  <Field value={o} onChangeText={(v) => setOption(i, v)} maxLength={120} placeholder={`選項 ${i + 1}`} accessibilityLabel={`選項 ${i + 1}`} style={correct ? { borderColor: palette.leaf300 } : undefined} />
                </View>
                {q.options.length > 2 && (
                  <IconBtn label={`刪除選項 ${i + 1}`} onPress={() => removeOption(i)}>
                    <X size={18} color={c.textMuted} />
                  </IconBtn>
                )}
              </Animated.View>
            );
          })}
          {q.options.length < 6 && (
            <PressableScale haptic="light" onPress={() => onChange({ options: [...q.options, ""] })} style={styles.addOpt} accessibilityLabel="加一個選項">
              <Plus size={16} color={c.primary} />
              <Text variant="callout" style={{ color: c.primary, fontWeight: "700" }}>
                加一個選項
              </Text>
            </PressableScale>
          )}
        </View>
      ) : (
        <Text variant="caption" color="textMuted" style={{ marginTop: 10 }}>
          大家自由寫一段話，沒有對錯；交出後彼此看得到。
        </Text>
      )}
    </View>
  );
}

function IconBtn({ label, onPress, disabled, children }: { label: string; onPress: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <PressableScale haptic="select" scaleTo={0.9} hitSlop={4} disabled={disabled} onPress={onPress} accessibilityLabel={label} style={styles.iconBtn}>
      {children}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", paddingTop: 60, paddingHorizontal: space.xl },
  card: { borderRadius: radii.card, padding: 16, marginTop: 14 },
  row: { flexDirection: "row", gap: 8 },
  template: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: radii.card, marginTop: 14 },
  templateIcon: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  qHead: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 },
  optRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  correct: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 1.5 },
  addOpt: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, alignSelf: "flex-start" },
  addRow: { flexDirection: "row", gap: 10, marginTop: 14 },
  add: { flex: 1, alignItems: "center", gap: 4, paddingVertical: 16, borderRadius: radii.card },
  iconBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
});
