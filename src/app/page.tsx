import { BookOpen, Code2, Compass, Dumbbell, Footprints, GraduationCap, Library, Sailboat, Ticket, Trophy } from "lucide-react";
import { Voyage } from "@/components/boat/Voyage";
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

export default function Landing() {
  return (
    <>
      <Page className="flex min-h-dvh flex-col pt-5 pb-44">
        <figure className="overflow-hidden rounded-[2rem] shadow-[var(--shadow-card)]">
          <Voyage position={0.64} label="示意：大家的共同進度 64%" className="rounded-[2rem]" />
        </figure>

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
