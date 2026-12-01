import { Sailboat } from "lucide-react";
import { Voyage } from "@/components/boat/Voyage";
import { Button } from "@/components/ui/Button";
import { Page } from "@/components/ui/Layout";

/** B-1 首頁 Landing（在 PrototypeProvider 外，不讀假資料） */

const CORES = [
  { name: "初衷", line: "我們為什麼出發？寫下共同使命，累的時候回來看一眼。" },
  { name: "行動", line: "我們今天做了什麼？計時或記一筆，每一點努力都算數。" },
  { name: "成果", line: "我們一起抵達了哪裡？旅程結束，看見大家完成的事。" },
];

const EXAMPLES = ["30 天一起讀完馬太福音", "21 天養成運動習慣", "90 天準備研究所考試", "一年讀完 24 本書", "30 天完成一個網站專案"];

export default function Landing() {
  return (
    <Page className="flex min-h-dvh flex-col pt-6 pb-10">
      <div className="flex items-center gap-2 text-sea-600">
        <Sailboat size={22} aria-hidden />
        <span className="font-semibold text-ink-900">同航 OAR</span>
      </div>

      <section className="pt-10">
        <h1 className="text-2xl font-semibold leading-snug">
          和夥伴一起出發，
          <br />
          一起抵達。
        </h1>
        <p className="mt-1 text-[15px] font-medium text-sea-600">Together, We Move Forward.</p>
        <p className="mt-4 text-[15px] leading-relaxed text-ink-700">
          建立一個房間，和有共同目標的朋友寫下初衷、記錄每天的行動，看著同一艘船慢慢靠岸。
        </p>
      </section>

      <figure className="pt-8">
        <Voyage position={0.64} label="示意：大家的共同進度 64%，船已經走過一半以上" />
        <figcaption className="mt-2 text-center text-[13px] text-ink-500">每個人的紀錄，都讓同一艘船往前一點。</figcaption>
      </figure>

      <section className="pt-8">
        <h2 className="text-[15px] font-semibold text-ink-700">三個核心</h2>
        <dl className="mt-2 divide-y divide-line">
          {CORES.map((c) => (
            <div key={c.name} className="flex gap-4 py-3">
              <dt className="w-10 shrink-0 text-[15px] font-semibold text-sea-600">{c.name}</dt>
              <dd className="text-[15px] leading-relaxed text-ink-700">{c.line}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="pt-6">
        <h2 className="text-[15px] font-semibold text-ink-700">可以這樣用</h2>
        <ul className="mt-2 space-y-1 text-[15px] text-ink-700">
          {EXAMPLES.map((e) => (
            <li key={e} className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-leaf-500" aria-hidden />
              {e}
            </li>
          ))}
        </ul>
      </section>

      <div className="space-y-3 pt-10">
        <Button href="/login" block size="lg">
          開始使用
        </Button>
        <Button href="/join" variant="secondary" block>
          我有邀請碼
        </Button>
      </div>

      <p className="mt-auto pt-10 text-center text-[13px] leading-relaxed text-ink-500">
        這是 Phase 1 示範版：資料只存在你的瀏覽器，尚未連接資料庫。
      </p>
    </Page>
  );
}
