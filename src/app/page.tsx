import { BookOpen, Check, Code2, Compass, Dumbbell, Flame, Footprints, GraduationCap, Library, Sailboat, Ticket, Timer, Trophy } from "lucide-react";
import { CoverArt } from "@/components/art";
import { BigButton, BottomBar } from "@/components/entry/ui";
import { IconTile, type Tone } from "@/components/ui/App";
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
      <div className="absolute top-8 left-0 w-[46%] -rotate-[7deg] overflow-hidden rounded-3xl bg-white p-1.5 shadow-[var(--shadow-card)]">
        <CoverArt cover="book" className="aspect-[3/4] h-auto w-full rounded-[1.25rem]" />
      </div>
      <div className="absolute top-8 right-0 w-[46%] rotate-[7deg] overflow-hidden rounded-3xl bg-white p-1.5 shadow-[var(--shadow-card)]">
        <CoverArt cover="mountain" className="aspect-[3/4] h-auto w-full rounded-[1.25rem]" />
      </div>
      <div className="absolute top-0 left-1/2 z-10 w-[52%] -translate-x-1/2 overflow-hidden rounded-3xl bg-white p-1.5 shadow-[var(--shadow-float)]">
        <CoverArt cover="boat" className="aspect-[3/4] h-auto w-full rounded-[1.25rem]" />
      </div>
      <Badge className="top-3 left-1" icon={Timer} tone="sun" text="25 分" />
      <Badge className="right-1 bottom-10" icon={Flame} tone="coral" text="7 天" />
      <Badge className="bottom-0 left-1/2 z-20 -translate-x-1/2" icon={Check} tone="leaf" text="今天完成" solid />
    </figure>
  );
}

function Badge({ className, icon, tone, text, solid }: { className: string; icon: typeof Timer; tone: Tone; text: string; solid?: boolean }) {
  return (
    <span
      className={`absolute z-20 inline-flex items-center gap-1.5 rounded-full bg-white py-1 pr-3 pl-1 text-[13px] font-bold text-ink-900 shadow-[var(--shadow-float)] ${className}`}
      aria-hidden
    >
      <IconTile icon={icon} tone={tone} size="sm" solid={solid} className="h-7 w-7 rounded-full" />
      {text}
    </span>
  );
}

export default function Landing() {
  return (
    <>
      <Page className="flex min-h-dvh flex-col pt-8 pb-44">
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
            <li key={c.name} className="flex flex-col items-center rounded-3xl bg-white px-2 py-4 text-center shadow-[var(--shadow-card)]">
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

        {!isSupabaseConfigured && <p className="mt-auto pt-8 text-center text-[12px] text-ink-500">示範版：資料只存在你的瀏覽器</p>}
      </Page>

      <BottomBar className="flex-col">
        <BigButton href="/login" className="w-full">
          開始
        </BigButton>
        <BigButton href="/join" variant="soft" icon={Ticket} className="w-full">
          輸入邀請碼
        </BigButton>
      </BottomBar>
    </>
  );
}
