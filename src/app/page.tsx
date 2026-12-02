import { BookOpen, Check, ChevronRight, Code2, Compass, Dumbbell, Flame, Footprints, GraduationCap, Library, Sailboat, Ticket, Timer, Trophy, UserRound } from "lucide-react";
import Link from "next/link";
import { CoverArt } from "@/components/art";
import { IconTile, type Tone } from "@/components/ui/App";
import { cn } from "@/lib/cn";
import { Page } from "@/components/ui/Layout";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/** B-1 首頁：App 啟動／介紹畫面（在 PrototypeProvider 外，不讀假資料） */

const CORES: { icon: typeof Compass; tone: Tone; name: string; label: string }[] = [
  { icon: Compass, tone: "sea", name: "初衷", label: "為何出發" },
  { icon: Footprints, tone: "sun", name: "行動", label: "每天一點" },
  { icon: Trophy, tone: "leaf", name: "成果", label: "一起抵達" },
];

const USES: { icon: typeof BookOpen; tone: Tone; label: string }[] = [
  { icon: BookOpen, tone: "sun", label: "讀經" },
  { icon: Dumbbell, tone: "leaf", label: "運動" },
  { icon: GraduationCap, tone: "coral", label: "備考" },
  { icon: Library, tone: "sea", label: "讀書" },
  { icon: Code2, tone: "sand", label: "專案" },
];

/** 主視覺：三張場景插畫卡片輕微交疊，上面浮著小小的進度徽章 */
function HeroCollage() {
  return (
    <figure className="relative mx-auto h-64 w-full max-w-sm" aria-label="示意：讀書、運動、挑戰，大家各自出發一起前進">
      <div
        className="float absolute top-8 left-0 w-[46%] -rotate-[7deg] overflow-hidden rounded-3xl bg-white p-1.5 shadow-[var(--shadow-card)]"
        style={floatDelay(-1.2)}
      >
        <CoverArt cover="book" className="aspect-[3/4] h-auto w-full rounded-[1.25rem]" />
      </div>
      <div
        className="float absolute top-8 right-0 w-[46%] rotate-[7deg] overflow-hidden rounded-3xl bg-white p-1.5 shadow-[var(--shadow-card)]"
        style={floatDelay(-3.4)}
      >
        <CoverArt cover="mountain" className="aspect-[3/4] h-auto w-full rounded-[1.25rem]" />
      </div>
      <div className="float absolute top-0 left-1/2 z-10 w-[52%] -translate-x-1/2 overflow-hidden rounded-3xl bg-white p-1.5 shadow-[var(--shadow-float)]">
        <CoverArt cover="boat" className="aspect-[3/4] h-auto w-full rounded-[1.25rem]" />
      </div>
      <Badge className="top-3 left-1" icon={Timer} tone="sun" text="25 分" delay={-0.6} />
      <Badge className="right-1 bottom-10" icon={Flame} tone="coral" text="7 天" delay={-2.6} />
      <Badge className="bottom-0 left-1/2 z-20 -translate-x-1/2" icon={Check} tone="leaf" text="今天完成" solid delay={-4.1} />
    </figure>
  );
}

/** 漂浮動畫錯開（負值＝一開始就在循環中段，彼此不同步） */
function floatDelay(s: number): React.CSSProperties {
  return { "--float-delay": `${s}s` } as React.CSSProperties;
}

function Badge({
  className,
  icon,
  tone,
  text,
  solid,
  delay,
}: {
  className: string;
  icon: typeof Timer;
  tone: Tone;
  text: string;
  solid?: boolean;
  delay: number;
}) {
  return (
    <span
      className={cn(
        "float absolute z-20 inline-flex items-center gap-1.5 rounded-full bg-white py-1 pr-3 pl-1 text-[13px] font-bold text-ink-900 shadow-[var(--shadow-float)]",
        className,
      )}
      style={floatDelay(delay)}
      aria-hidden
    >
      <IconTile icon={icon} tone={tone} size="sm" solid={solid} className="h-7 w-7 rounded-full" />
      {text}
    </span>
  );
}

/** 首頁的兩個入口：大卡片按鈕（左圖示、標題＋一句說明、右箭頭） */
function EntryCard({
  href,
  icon: Icon,
  title,
  hint,
  primary,
}: {
  href: string;
  icon: typeof Timer;
  title: string;
  hint: string;
  primary?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "press flex min-h-[4.75rem] items-center gap-3.5 rounded-3xl py-3.5 pr-4 pl-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sea-500",
        primary ? "bg-sea-500 text-white shadow-[var(--shadow-float)]" : "bg-white text-ink-900 shadow-[var(--shadow-card)]",
      )}
    >
      {primary ? (
        <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-white" aria-hidden>
          <Icon size={24} strokeWidth={2} />
        </span>
      ) : (
        <IconTile icon={Icon} tone="sun" className="h-12 w-12" />
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] leading-tight font-bold">{title}</span>
        <span className={cn("mt-1 block text-[13px]", primary ? "text-sea-50" : "text-ink-500")}>{hint}</span>
      </span>
      <ChevronRight size={22} className={cn("shrink-0", primary ? "text-white/80" : "text-ink-300")} aria-hidden />
    </Link>
  );
}

export default function Landing() {
  return (
    <>
      <Page className="pb-safe flex min-h-dvh flex-col pt-8">
        <HeroCollage />

        <section className="flex flex-col items-center pt-7 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-white py-1.5 pr-3.5 pl-1.5 shadow-[var(--shadow-card)]">
            <IconTile icon={Sailboat} tone="sea" solid size="sm" />
            <span className="text-[15px] font-bold text-ink-900">同航 OAR</span>
          </span>
          <h1 className="mt-5 text-[28px] font-bold leading-tight text-ink-900">一起出發，一起抵達</h1>
          <p className="mt-1.5 text-[15px] font-medium text-sea-600">Together, We Move Forward.</p>
        </section>

        <ul className="mt-8 grid grid-cols-3 gap-3" aria-label="三個核心">
          {CORES.map((c) => (
            <li key={c.name} className="anim-in flex flex-col items-center rounded-3xl bg-white px-2 py-4 text-center shadow-[var(--shadow-card)]">
              <IconTile icon={c.icon} tone={c.tone} size="lg" />
              <span className="mt-2 text-[15px] font-bold text-ink-900">{c.name}</span>
              <span className="text-[12px] text-ink-500">{c.label}</span>
            </li>
          ))}
        </ul>

        <ul className="-mx-5 mt-6 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" aria-label="可以這樣用">
          {USES.map((u) => (
            <li key={u.label} className="shrink-0">
              <span className="inline-flex h-12 items-center gap-2 rounded-full bg-white pr-4 pl-2 text-[14px] font-semibold text-ink-700 shadow-[var(--shadow-card)]">
                <IconTile icon={u.icon} tone={u.tone} size="sm" />
                {u.label}
              </span>
            </li>
          ))}
        </ul>

        <nav aria-label="開始使用" className="stagger mt-auto flex flex-col gap-3 pt-8 pb-6">
          <EntryCard href="/login" icon={UserRound} title="建立或登入帳號" hint="第一次使用也從這裡開始" primary />
          <EntryCard href="/join" icon={Ticket} title="朋友給了我邀請碼" hint="直接加入朋友的房間" />
          {!isSupabaseConfigured && <p className="pt-1 text-center text-[12px] text-ink-500">示範版：資料只存在你的瀏覽器</p>}
        </nav>
      </Page>
    </>
  );
}
