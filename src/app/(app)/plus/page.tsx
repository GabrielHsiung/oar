"use client";

import { Check, ChevronLeft, Minus, Sparkles } from "lucide-react";
import Link from "next/link";
import { Mascot } from "@/components/brand/Mascot";
import { usePlan } from "@/components/plus/usePlan";
import { PhotoFrame } from "@/components/frames/PhotoFrame";
import { ThemeArt } from "@/components/themes/ThemeArt";
import { THEMES } from "@/components/themes/themes";
import { Card, SectionTitle } from "@/components/ui/App";
import { Page } from "@/components/ui/Layout";
import { cn } from "@/lib/cn";
import { FRAMES } from "@/lib/frames";
import { PLANS, PLUS_PERKS } from "@/lib/plans";

/** 想先試用的聯絡方式（佔位；上線前換成真的信箱） */
const CONTACT_HREF = `mailto:hello@example.com?subject=${encodeURIComponent("想試用拍拍 Plus")}`;

const free = PLANS.free.limits;
const plus = PLANS.plus.limits;

/** 免費版 vs Plus：數字都從 PLANS 來 */
const COMPARE: { label: string; free: string | boolean; plus: string | boolean }[] = [
  { label: "同時進行的旅程", free: `${free.maxActiveRooms} 個`, plus: `${plus.maxActiveRooms} 個` },
  { label: "房間人數上限", free: `${free.maxMembers} 人`, plus: `${plus.maxMembers} 人` },
  { label: "特別房間主題", free: free.premiumThemes, plus: plus.premiumThemes },
  { label: "我的相框", free: free.photoFrames, plus: plus.photoFrames },
  { label: "特別表情與頭像框", free: free.premiumReactions, plus: plus.premiumReactions },
  { label: "進階設定", free: free.advancedSettings, plus: plus.advancedSettings },
];

function Cell({ v, strong }: { v: string | boolean; strong?: boolean }) {
  if (v === true) return <Check size={18} strokeWidth={3} className={strong ? "text-sun-400" : "text-leaf-500"} aria-label="有" />;
  if (v === false) return <Minus size={16} className="text-ink-300" aria-label="沒有" />;
  return <span className={cn("tabular text-[15px] font-bold", strong ? "text-white" : "text-ink-700")}>{v}</span>;
}

/** 拍拍 Plus：簡短介紹、免費版／Plus 比較、目前狀態。還沒開放付款，Plus 由管理員開通。 */
export default function PlusPage() {
  const { isPlus, until } = usePlan();

  return (
    <Page className={cn(isPlus ? "pb-12" : "pb-44")}>
      {/* 主視覺：星空主題當背景＋拍拍 */}
      <header className="relative -mx-5 overflow-hidden rounded-b-[2.25rem] sm:mx-0 sm:mt-4 sm:rounded-[2rem]">
        <ThemeArt theme="starry" animated className="absolute inset-0 h-full w-full" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-ink-900/40" aria-hidden />
        <div className="relative flex flex-col items-center px-6 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-7 text-center">
          <div className="flex w-full">
            <Link
              href="/me"
              aria-label="返回"
              className="press inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md"
            >
              <ChevronLeft size={22} aria-hidden />
            </Link>
          </div>
          <Mascot mood="clap" size={104} className="-mt-2 drop-shadow-[0_8px_24px_rgb(0_0_0/0.25)]" />
          <h1 className="mt-2 flex items-center gap-2 text-[30px] leading-tight font-black tracking-wide text-white">
            拍拍 Plus
            <Sparkles size={22} className="text-sun-400" aria-hidden />
          </h1>
          <p className="mt-1 text-[15px] text-white/80">更多旅程、更大的房間、更漂亮的畫面</p>
          <p
            className={cn(
              "mt-4 inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[14px] font-bold backdrop-blur-md",
              isPlus ? "bg-sun-400 text-ink-900" : "bg-white/15 text-white",
            )}
          >
            {isPlus ? (
              <>
                <Sparkles size={15} aria-hidden />
                {until ? `Plus 到 ${until}` : "你是 Plus 會員"}
              </>
            ) : (
              "你目前是免費版"
            )}
          </p>
        </div>
      </header>

      <SectionTitle>Plus 多了什麼</SectionTitle>
      <Card className="py-1.5">
        <ul className="divide-y divide-line">
          {PLUS_PERKS.map((p) => (
            <li key={p.title} className="flex items-center gap-3.5 py-3">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sand-100 text-[22px]" aria-hidden>
                {p.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold text-ink-900">{p.title}</span>
                <span className="block text-[13px] text-ink-500">{p.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <SectionTitle>特別房間主題</SectionTitle>
      <div className="-mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {THEMES.map((t) => (
          <figure key={t.id} className="w-32 shrink-0 snap-start">
            <ThemeArt theme={t.id} className="aspect-[4/5] h-auto w-full rounded-2xl shadow-[var(--shadow-card)]" />
            <figcaption className="mt-1.5 text-center text-[13px] font-semibold text-ink-700">{t.name}</figcaption>
          </figure>
        ))}
      </div>

      <SectionTitle>我的相框</SectionTitle>
      <div className="-mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {FRAMES.map((f, i) => (
          <figure key={f.id} className="w-32 shrink-0 snap-start">
            <div className="relative aspect-square overflow-hidden rounded-2xl shadow-[var(--shadow-card)]">
              <ThemeArt theme={(["sunset", "ocean", "sakura", "aurora", "starry", "sunset"] as const)[i % 6]} className="absolute inset-0 h-full w-full" />
              <PhotoFrame frame={f.id} date="12/24" />
            </div>
            <figcaption className="mt-1.5 text-center text-[13px] font-semibold text-ink-700">{f.name}</figcaption>
          </figure>
        ))}
      </div>
      <p className="mt-2 px-1 text-[13px] text-ink-500">選一個相框，朋友看到你的每一張照片都會套上。</p>

      <SectionTitle>免費版與 Plus</SectionTitle>
      <Card className="overflow-hidden p-0">
        <div className="grid grid-cols-[1fr_5rem_5rem] items-stretch text-center">
          <span />
          <span className="py-3 text-[13px] font-bold text-ink-500">免費版</span>
          <span className="flex items-center justify-center gap-1 rounded-t-2xl bg-ink-900 py-3 text-[13px] font-bold text-sun-400">
            <Sparkles size={12} aria-hidden />
            Plus
          </span>
          {COMPARE.map((row, i) => (
            <div key={row.label} className="contents">
              <span className={cn("flex items-center px-4 py-3.5 text-left text-[14px] font-semibold text-ink-900", i > 0 && "border-t border-line")}>
                {row.label}
              </span>
              <span className={cn("flex items-center justify-center", i > 0 && "border-t border-line")}>
                <Cell v={row.free} />
              </span>
              <span
                className={cn(
                  "flex items-center justify-center bg-ink-900",
                  i > 0 && "border-t border-white/10",
                  i === COMPARE.length - 1 && "rounded-b-2xl",
                )}
              >
                <Cell v={row.plus} strong />
              </span>
            </div>
          ))}
        </div>
      </Card>
      <p className="mt-3 px-1 text-[13px] leading-relaxed text-ink-500">
        免費版就能完整使用拍拍：建房、計時、拍照、日誌、回顧都不限。Plus 是給想要更多、更漂亮的人。
      </p>

      {isPlus && (
        <p className="mt-6 flex items-center justify-center gap-1.5 text-[14px] font-semibold text-ink-700">
          <Sparkles size={16} className="text-sun-700" aria-hidden />
          謝謝你支持拍拍
        </p>
      )}

      {!isPlus && (
        <div className="pb-safe fixed inset-x-0 bottom-0 z-20 rounded-t-3xl bg-white/95 shadow-[var(--shadow-float)] backdrop-blur">
          <div className="mx-auto w-full max-w-lg px-5 pt-3 pb-2 text-center">
            <button
              type="button"
              disabled
              className="inline-flex h-14 w-full cursor-not-allowed items-center justify-center gap-2 rounded-2xl bg-ink-900/85 text-base font-bold text-white/85"
            >
              <Sparkles size={18} className="text-sun-400" aria-hidden />
              即將開放訂閱
            </button>
            <a href={CONTACT_HREF} className="mt-2 inline-block py-1 text-[13px] font-semibold text-sea-600">
              想先試用？聯絡我們
            </a>
          </div>
        </div>
      )}
    </Page>
  );
}
