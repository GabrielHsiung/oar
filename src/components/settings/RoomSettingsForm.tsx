"use client";

import {
  CalendarDays,
  CalendarRange,
  Flag,
  Globe,
  Infinity as InfinityIcon,
  Info,
  ListChecks,
  Minus,
  Plus,
  Ruler,
  Save,
  Target,
  Users,
} from "lucide-react";
import { useState } from "react";
import { CoverArt, RoomBanner } from "@/components/art";
import { MemberLimitLock } from "@/components/plus/PlusLockButton";
import { ThemePicker } from "@/components/themes/ThemePicker";
import { Card, IconTile, SectionTitle } from "@/components/ui/App";
import { Input, Textarea } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { addDays, formatDateLong, journeyLength } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import { limitsOf } from "@/lib/plans";
import { usePrototype } from "@/lib/store/prototype-store";
import type { CoverKey, GoalMode, Room } from "@/lib/types";
import { CoverPicker } from "./CoverPicker";
import { GoalModePicker } from "./GoalModePicker";
import { ToggleRow } from "./ToggleRow";

interface Draft {
  name: string;
  description: string;
  cover: CoverKey;
  coverPhoto: string | null;
  theme: string | null;
  startDate: string;
  endDate: string;
  noEnd: boolean;
  endsOnGoal: boolean;
  goalMode: GoalMode;
  goalTarget: string;
  goalUnit: string;
  memberLimit: number;
}

function fromRoom(room: Room): Draft {
  return {
    name: room.name,
    description: room.description,
    cover: room.cover,
    coverPhoto: room.coverPhoto,
    theme: room.theme ?? null,
    startDate: room.startDate,
    endDate: room.endDate ?? addDays(room.startDate, 29),
    noEnd: room.endDate === null,
    endsOnGoal: room.endsOnGoal,
    goalMode: room.goalMode,
    goalTarget: String(room.goalTarget),
    goalUnit: room.goalUnit,
    memberLimit: room.memberLimit,
  };
}

const MAX_MEMBERS = 50;

/** 一列：左圖示＋右側控制項 */
function Row({
  icon: Icon,
  tone = "sea",
  label,
  children,
}: {
  icon: typeof CalendarDays;
  tone?: "sea" | "leaf" | "sun" | "sand";
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-14 items-center gap-3 py-2.5">
      <IconTile icon={Icon} tone={tone} />
      <span className="min-w-0 flex-1 text-[15px] font-semibold text-ink-900">{label}</span>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-2xl bg-sand-100 px-3 py-2.5 text-[13px] leading-snug text-ink-700">
      <Info size={16} className="mt-px shrink-0 text-ink-500" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/** 房主的房間設定：名稱、封面、期間、目標模式、公開到探索、人數上限 */
export function RoomSettingsForm({ room, memberCount }: { room: Room; memberCount: number }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const [d, setD] = useState<Draft>(() => fromRoom(room));
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  // 人數上限與特別主題看房主（建立者）的方案，跟伺服器一致
  const ownerLimits = limitsOf(state.profiles.find((p) => p.id === room.createdBy));
  // 免費版：原本就超過上限的舊房間可以維持，但不能再往上加
  const maxMembers = Math.max(ownerLimits.maxMembers, room.memberLimit);

  const checklist = room.goalType === "checklist";
  const usesTarget = !checklist && (d.goalMode === "total" || d.goalMode === "per_member");
  const usesUnit = !checklist && d.goalMode !== "none";
  const targetNum = Number(d.goalTarget);
  const endDate = d.noEnd ? null : d.endDate;
  const dirty =
    d.name.trim() !== room.name ||
    d.description.trim() !== room.description ||
    d.cover !== room.cover ||
    d.coverPhoto !== room.coverPhoto ||
    d.theme !== (room.theme ?? null) ||
    d.startDate !== room.startDate ||
    endDate !== room.endDate ||
    (d.goalMode === "none" ? false : d.endsOnGoal) !== room.endsOnGoal ||
    d.goalMode !== room.goalMode ||
    (usesTarget && targetNum !== room.goalTarget) ||
    (usesUnit && d.goalUnit.trim() !== room.goalUnit) ||
    d.memberLimit !== room.memberLimit;
  const days = endDate ? journeyLength(d.startDate, endDate) : null;

  // 公開設定：切換就生效，不必按儲存
  const setVisibility = (on: boolean) => {
    const r = actions.updateRoomSettings(room.id, { visibility: on ? "public" : "private" });
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    toast(on ? "已公開到探索" : "已設為不公開，探索看不到了", "success");
  };

  const save = () => {
    if (!d.name.trim()) return setError("房間名稱不能空白。");
    if (!d.startDate) return setError("請選開始日期。");
    if (!d.noEnd && !d.endDate) return setError("請選結束日期，或打開「不設期限」。");
    if (usesTarget && !(targetNum > 0)) return setError("目標量要大於 0。");
    if (usesUnit && !d.goalUnit.trim()) return setError("請填單位。");
    const r = actions.updateRoomSettings(room.id, {
      name: d.name,
      description: d.description.trim(),
      cover: d.cover,
      coverPhoto: d.coverPhoto,
      theme: d.theme,
      startDate: d.startDate,
      endDate,
      endsOnGoal: d.goalMode === "none" ? false : d.endsOnGoal,
      goalMode: d.goalMode,
      ...(usesTarget ? { goalTarget: targetNum } : {}),
      ...(usesUnit ? { goalUnit: d.goalUnit.trim() } : {}),
      memberLimit: d.memberLimit,
    });
    if (!r.ok) {
      setError(r.error);
      toast(r.error, "error");
      return;
    }
    setError(null);
    toast("已儲存房間設定", "success");
  };

  return (
    <div>
      {/* 名稱與封面 */}
      <Card className="overflow-hidden p-0">
        <RoomBanner room={{ name: d.name, cover: d.cover, coverPhoto: d.coverPhoto, theme: d.theme }} animated className="h-36 rounded-none" />
        <div className="space-y-3 p-4">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-ink-500">房間名稱</span>
            <Input value={d.name} maxLength={40} onChange={(e) => set("name", e.target.value)} className="h-12 text-[17px] font-semibold" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-ink-500">一句說明</span>
            <Textarea
              value={d.description}
              rows={2}
              maxLength={200}
              onChange={(e) => set("description", e.target.value)}
              placeholder="例如：每天讀一章，一起讀完新約"
            />
          </label>
        </div>
      </Card>

      <SectionTitle>封面</SectionTitle>
      <CoverPicker
        cover={d.cover}
        photo={d.coverPhoto}
        themed={Boolean(d.theme)}
        onCover={(c) => setD((x) => ({ ...x, cover: c, theme: null }))}
        onPhoto={(p) => setD((x) => ({ ...x, coverPhoto: p, theme: p ? null : x.theme }))}
        roomId={room.id}
        userId={state.currentUserId}
      />
      <Card className="mt-3 pb-2">
        <ThemePicker
          value={d.theme}
          onChange={(t) => setD((x) => ({ ...x, theme: t, coverPhoto: t ? null : x.coverPhoto }))}
          locked={!ownerLimits.premiumThemes}
          plain={<CoverArt cover={d.cover} className="h-full w-full rounded-none" />}
        />
      </Card>

      <SectionTitle>期間</SectionTitle>
      <Card className="py-1.5">
        <div className="divide-y divide-line">
          <Row icon={CalendarDays} label="開始">
            <Input
              type="date"
              aria-label="開始日期"
              value={d.startDate}
              onChange={(e) => set("startDate", e.target.value)}
              className="h-12 w-[10.5rem]"
            />
          </Row>
          <ToggleRow
            icon={InfinityIcon}
            tone="sand"
            title="不設期限"
            subtitle="想做多久就多久"
            on={d.noEnd}
            onChange={(v) => set("noEnd", v)}
          />
          {!d.noEnd && (
            <Row icon={CalendarRange} tone="sun" label="結束">
              <Input
                type="date"
                aria-label="結束日期"
                value={d.endDate}
                min={d.startDate}
                onChange={(e) => set("endDate", e.target.value)}
                className="h-12 w-[10.5rem]"
              />
            </Row>
          )}
          {d.goalMode !== "none" && (
            <ToggleRow
              icon={Flag}
              tone="leaf"
              title="達標就抵達"
              subtitle="達成共同目標時自動結束旅程"
              on={d.endsOnGoal}
              onChange={(v) => set("endsOnGoal", v)}
            />
          )}
        </div>
      </Card>
      {days !== null && d.endDate >= d.startDate && (
        <p className="tabular mt-2 px-1 text-[13px] text-ink-500">
          {formatDateLong(d.startDate)} → {formatDateLong(d.endDate)} · 共 {days} 天
        </p>
      )}

      <SectionTitle>目標</SectionTitle>
      <GoalModePicker value={d.goalMode} onChange={(m) => set("goalMode", m)} />
      <Card className="mt-3 space-y-3">
        {usesTarget && (
          <label className="flex items-center gap-3">
            <IconTile icon={Target} tone="leaf" />
            <span className="min-w-0 flex-1 text-[15px] font-semibold text-ink-900">
              {d.goalMode === "per_member" ? "每人目標" : "共同總量"}
            </span>
            <Input
              type="number"
              inputMode="decimal"
              min={1}
              value={d.goalTarget}
              onChange={(e) => set("goalTarget", e.target.value)}
              className="tabular h-12 w-28 text-right text-[17px] font-bold"
            />
          </label>
        )}
        {usesUnit && (
          <label className="flex items-center gap-3">
            <IconTile icon={Ruler} tone="sand" />
            <span className="min-w-0 flex-1 text-[15px] font-semibold text-ink-900">單位</span>
            <Input
              value={d.goalUnit}
              maxLength={10}
              onChange={(e) => set("goalUnit", e.target.value)}
              className="h-12 w-28 text-center"
              placeholder="分鐘"
            />
          </label>
        )}
        {d.goalMode === "per_member" && usesTarget && targetNum > 0 && (
          <p className="tabular rounded-2xl bg-leaf-100 px-3 py-2.5 text-center text-[15px] font-semibold text-leaf-600">
            {formatNumber(targetNum)} × {memberCount} 人 = {formatNumber(targetNum * memberCount)} {d.goalUnit}
          </p>
        )}
        {d.goalMode === "individual" && (
          <p className="flex items-start gap-2 rounded-2xl bg-sun-100 px-3 py-2.5 text-[13px] leading-snug text-sun-700">
            <ListChecks size={16} className="mt-px shrink-0" aria-hidden />
            <span>每個人在「任務」設定自己每天要做多少，船＝大家完成率的平均</span>
          </p>
        )}
        {d.goalMode === "none" && <Note>不顯示船，每個人看自己的進度</Note>}
        {checklist && d.goalMode !== "none" && <Note>目標＝共同里程碑的數量，在「任務」的 Checklist 調整</Note>}
      </Card>

      <SectionTitle>公開到探索</SectionTitle>
      <Card className="space-y-2 py-1.5 pb-3">
        <ToggleRow
          icon={Globe}
          tone={room.visibility === "public" ? "leaf" : "sand"}
          title="公開到探索"
          subtitle={room.visibility === "public" ? "大家都找得到這個房間" : "只有拿到邀請碼的人能加入"}
          on={room.visibility === "public"}
          onChange={setVisibility}
        />
        <Note>公開後，所有人都能在探索看到這個房間並申請加入，要你核可才會加入；邀請碼照樣可以用</Note>
      </Card>

      <SectionTitle>人數上限</SectionTitle>
      <Card className="flex items-center gap-3">
        <IconTile icon={Users} tone="sea" />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-ink-900">最多幾人</span>
          <span className="block text-[13px] text-ink-500">
            目前 {memberCount} 人{ownerLimits.maxMembers < MAX_MEMBERS ? `・免費版最多 ${ownerLimits.maxMembers} 人` : ""}
          </span>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="減少人數上限"
            disabled={d.memberLimit <= Math.max(1, memberCount)}
            onClick={() => set("memberLimit", d.memberLimit - 1)}
            className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-sand-100 text-ink-700 transition-transform active:scale-95 disabled:opacity-40"
          >
            <Minus size={20} />
          </button>
          <span className="tabular w-10 text-center text-[22px] font-bold text-ink-900" aria-live="polite">
            {d.memberLimit}
          </span>
          {d.memberLimit >= maxMembers && maxMembers < MAX_MEMBERS ? (
            <MemberLimitLock max={ownerLimits.maxMembers} />
          ) : (
            <button
              type="button"
              aria-label="增加人數上限"
              disabled={d.memberLimit >= MAX_MEMBERS}
              onClick={() => set("memberLimit", d.memberLimit + 1)}
              className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-sand-100 text-ink-700 transition-transform active:scale-95 disabled:opacity-40"
            >
              <Plus size={20} />
            </button>
          )}
        </div>
      </Card>

      {error && (
        <p className="mt-4 text-center text-[14px] text-coral-700" role="alert">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={save}
        disabled={!dirty}
        className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-3xl bg-sea-500 text-[17px] font-bold text-white shadow-[var(--shadow-card)] transition-transform active:scale-[0.98] disabled:opacity-40"
      >
        <Save size={20} aria-hidden />
        {dirty ? "儲存設定" : "已是最新"}
      </button>
    </div>
  );
}
