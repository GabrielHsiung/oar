import { ArrowRight, Camera, Ticket } from "lucide-react";
import Link from "next/link";
import { CoverArt } from "@/components/art";
import { Mascot } from "@/components/brand/Mascot";
import { Page } from "@/components/ui/Layout";
import { cn } from "@/lib/cn";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { CoverKey } from "@/lib/types";

/** 首頁（v9 拍拍）：社交拍照 App 的開場——兩張拍立得照片、表情泡泡、一句話、兩顆按鈕。在 PrototypeProvider 外，不讀資料。 */

/** 漂浮動畫錯開（負值＝一開始就在循環中段，彼此不同步） */
function floatDelay(s: number): React.CSSProperties {
  return { "--float-delay": `${s}s` } as React.CSSProperties;
}

/** 拍立得：方形照片＋疊在照片上的字幕泡泡＋左上角的人 */
function Snap({
  cover,
  who,
  tone,
  caption,
  className,
  delay,
}: {
  cover: CoverKey;
  who: string;
  tone: string;
  caption: string;
  className: string;
  delay: number;
}) {
  return (
    <div className={cn("float absolute rounded-[1.75rem] bg-white p-2 pb-2 shadow-[var(--shadow-float)]", className)} style={floatDelay(delay)}>
      <div className="relative overflow-hidden rounded-[1.35rem]">
        <CoverArt cover={cover} className="aspect-square h-auto w-full rounded-none" />
        <span className="absolute top-2 left-2 inline-flex items-center gap-1.5 rounded-full bg-white/90 py-0.5 pr-2.5 pl-0.5 text-[11px] font-bold text-ink-900 backdrop-blur">
          <span className={cn("inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px]", tone)}>{who.slice(0, 1)}</span>
          {who}
        </span>
        <span className="absolute inset-x-2 bottom-2 truncate rounded-2xl bg-ink-900/55 px-3 py-1.5 text-center text-[12px] font-bold text-white backdrop-blur">
          {caption}
        </span>
      </div>
    </div>
  );
}

function Bubble({ className, children, delay }: { className: string; children: React.ReactNode; delay: number }) {
  return (
    <span
      className={cn(
        "float absolute z-20 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[15px] font-bold text-ink-900 shadow-[var(--shadow-float)]",
        className,
      )}
      style={floatDelay(delay)}
      aria-hidden
    >
      {children}
    </span>
  );
}

function Hero() {
  return (
    <figure className="relative mx-auto h-[21rem] w-full max-w-sm" aria-label="示意：朋友們各自拍一張，互相按讚加油">
      <Snap
        cover="mountain"
        who="小安"
        tone="bg-leaf-100 text-leaf-600"
        caption="爬到山頂了！"
        className="top-2 left-0 w-[58%] -rotate-[8deg]"
        delay={-2.2}
      />
      <Snap
        cover="book"
        who="以約"
        tone="bg-coral-100 text-coral-700"
        caption="讀經第 12 天 ☕"
        className="top-24 right-0 z-10 w-[62%] rotate-[5deg]"
        delay={-0.4}
      />
      <Bubble className="top-0 right-6" delay={-1.4}>
        ❤️ <span className="tabular text-[13px]">5</span>
      </Bubble>
      <Bubble className="bottom-24 left-2" delay={-3.1}>
        🔥👏
      </Bubble>
      <Bubble className="right-2 -bottom-1 z-20 bg-sun-100 text-[13px] text-sun-700" delay={-4.2}>
        出發 → 抵達・32 分
      </Bubble>
    </figure>
  );
}

export default function Landing() {
  const demo = !isSupabaseConfigured;
  return (
    <Page className="pb-safe flex min-h-dvh flex-col pt-10">
      <Hero />

      <section className="mt-6 flex flex-col items-center text-center">
        <Mascot mood="clap" size={104} />
        <p className="mt-1 text-[22px] font-black tracking-tight text-sea-600">
          拍拍 <span className="text-[15px] font-bold text-ink-500">Paipai</span>
        </p>
        <h1 className="mt-2 text-[32px] leading-tight font-black text-ink-900">
          跟朋友拍一張
          <br />
          <span className="text-snap">一起往前</span>
        </h1>
      </section>

      <nav aria-label="開始使用" className="stagger mt-auto flex flex-col gap-3 pt-10 pb-6">
        <Link
          href={demo ? "/snap" : "/login"}
          className="press bg-snap inline-flex h-16 items-center justify-center gap-2 rounded-full text-[18px] font-bold text-white shadow-[0_12px_28px_rgb(31_149_242/0.35)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sea-500"
        >
          <Camera size={22} aria-hidden />
          {demo ? "進入示範" : "開始使用"}
          <ArrowRight size={20} aria-hidden />
        </Link>
        <Link
          href="/join"
          className="press inline-flex h-14 items-center justify-center gap-2 rounded-full bg-white text-[16px] font-bold text-ink-700 shadow-[var(--shadow-card)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sea-500"
        >
          <Ticket size={20} className="text-sea-500" aria-hidden />
          我有邀請碼
        </Link>
        {demo && <p className="pt-1 text-center text-[12px] text-ink-500">示範版：資料只存在你的瀏覽器</p>}
      </nav>
    </Page>
  );
}
