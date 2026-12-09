"use client";

import { Sparkles } from "lucide-react";
import Link from "next/link";
import { Mascot } from "@/components/brand/Mascot";
import { Sheet } from "@/components/ui/Sheet";
import { PlusBadge } from "./PlusBadge";

/**
 * 碰到 Plus 限制時的小面板：一張圖（預設拍拍）、一句話、「了解 Plus」＋一個替代做法。
 * 不推銷、不倒數、不擋路：關掉就回到原本的地方。
 */
export function PlusSheet({
  open,
  onClose,
  title,
  children,
  art,
  alt,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  /** 一句話說明 */
  children: React.ReactNode;
  /** 取代拍拍的圖（例如主題預覽） */
  art?: React.ReactNode;
  /** 另一個做法（例如「看看我的旅程」）；不給＝「先不用」 */
  alt?: { label: string; href?: string; onClick?: () => void };
}) {
  const altCls =
    "press inline-flex h-13 flex-1 items-center justify-center rounded-2xl bg-white text-[15px] font-bold text-ink-700 shadow-[var(--shadow-card)]";
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="flex flex-col items-center text-center">
        {art ?? <Mascot mood="wow" size={92} />}
        <p className="mt-3 inline-flex items-center gap-1.5">
          <PlusBadge />
        </p>
        <p className="mt-2 max-w-[20rem] text-[15px] leading-relaxed text-ink-700">{children}</p>
      </div>
      <div className="mt-5 flex gap-2.5">
        {alt?.href ? (
          <Link href={alt.href} className={altCls}>
            {alt.label}
          </Link>
        ) : (
          <button type="button" onClick={alt?.onClick ?? onClose} className={altCls}>
            {alt?.label ?? "先不用"}
          </button>
        )}
        <Link
          href="/plus"
          className="press inline-flex h-13 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-ink-900 text-[15px] font-bold text-white shadow-[var(--shadow-card)]"
        >
          <Sparkles size={17} className="text-sun-400" aria-hidden />
          了解 Plus
        </Link>
      </div>
    </Sheet>
  );
}
