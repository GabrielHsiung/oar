"use client";

import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";

/**
 * 隱私權政策／服務條款的版面（不需要登入）。
 * 返回：從 App 裡點進來的回上一頁；直接打開網址的回首頁。
 */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  const router = useRouter();
  const back = () => {
    if (typeof window !== "undefined" && window.history.length > 1) router.back();
    else router.push("/");
  };
  return (
    <main className="mx-auto min-h-dvh w-full max-w-lg bg-mist px-5 pb-16">
      <header className="pt-[max(env(safe-area-inset-top),0.75rem)]">
        <button
          type="button"
          onClick={back}
          className="-ml-2 inline-flex h-11 items-center gap-0.5 rounded-full pr-3 pl-1 text-[16px] font-medium text-sea-600 active:opacity-60"
        >
          <ChevronLeft size={24} strokeWidth={2.4} aria-hidden />
          返回
        </button>
        <h1 className="mt-1 px-1 text-[30px] leading-tight font-black text-ink-900">{title}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-2 px-1 text-[13px] text-ink-500">
          <span className="rounded-full bg-sun-100 px-2.5 py-0.5 font-bold text-sun-700">草稿</span>
          最後更新：{updated}
        </p>
      </header>
      <div className="mt-4 rounded-[1.25rem] bg-sun-100/60 px-4 py-3 text-[14px] leading-relaxed text-sun-700">
        這是正式上架前的草稿，內容會在諮詢專業意見後修訂。正式版本公布前，以下說明的是拍拍現在實際的做法。
      </div>
      <article className="legal mt-6 space-y-6 px-1 text-[15px] leading-[1.8] text-ink-700 [&_h2]:mb-1.5 [&_h2]:text-[17px] [&_h2]:font-bold [&_h2]:text-ink-900 [&_li]:ml-5 [&_li]:list-disc">
        {children}
      </article>
    </main>
  );
}
