import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/** 頁面內容欄：手機全寬，桌面置中最寬 32rem */
export function Page({ children, className }: { children: React.ReactNode; className?: string }) {
  return <main className={cn("mx-auto w-full max-w-lg px-5", className)}>{children}</main>;
}

/** 頁首：返回、標題、右側動作 */
export function PageHeader({
  title,
  subtitle,
  backHref,
  right,
}: {
  title: string;
  subtitle?: string;
  backHref?: string;
  right?: React.ReactNode;
}) {
  return (
    <header className="flex items-center gap-2 pt-4 pb-3">
      {backHref && (
        <Link
          href={backHref}
          aria-label="返回"
          className="-ml-2 inline-flex h-10 w-10 items-center justify-center rounded-full text-ink-700 hover:bg-sand-100"
        >
          <ChevronLeft size={22} />
        </Link>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-xl font-semibold">{title}</h1>
        {subtitle && <p className="truncate text-[13px] text-ink-500">{subtitle}</p>}
      </div>
      {right}
    </header>
  );
}

/** 區塊：小標題＋內容，用留白分隔而不是卡片 */
export function Section({
  title,
  action,
  children,
  className,
}: {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("py-4", className)}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between">
          {title && <h2 className="text-[15px] font-semibold text-ink-700">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** 唯一的「卡片」：只用在需要包起來的重點（例如初衷、計時器） */
export function Panel({ children, className, tone = "white" }: { children: React.ReactNode; className?: string; tone?: "white" | "sea" | "leaf" | "sand" }) {
  const bg = { white: "bg-white ring-1 ring-line", sea: "bg-sea-50", leaf: "bg-leaf-50", sand: "bg-sand-100" }[tone];
  return <div className={cn("rounded-[var(--radius-card)] p-4", bg, className)}>{children}</div>;
}

export function Divider({ className }: { className?: string }) {
  return <hr className={cn("border-line", className)} />;
}

export function EmptyState({ icon, title, body, action }: { icon?: React.ReactNode; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      {icon && <div className="mb-3 text-sea-400">{icon}</div>}
      <p className="font-medium text-ink-700">{title}</p>
      {body && <p className="mt-1 text-sm leading-relaxed text-ink-500">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** 小型統計：大數字＋說明 */
export function Stat({ value, label, className }: { value: React.ReactNode; label: string; className?: string }) {
  return (
    <div className={className}>
      <div className="tabular text-xl font-semibold text-ink-900">{value}</div>
      <div className="text-[13px] text-ink-500">{label}</div>
    </div>
  );
}

export function Tag({ children, tone = "sand", className }: { children: React.ReactNode; tone?: "sand" | "sea" | "leaf" | "sun" | "coral"; className?: string }) {
  const t = {
    sand: "bg-sand-100 text-ink-700",
    sea: "bg-sea-100 text-sea-700",
    leaf: "bg-leaf-100 text-leaf-600",
    sun: "bg-sun-100 text-sun-700",
    coral: "bg-coral-100 text-coral-700",
  }[tone];
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs", t, className)}>{children}</span>;
}

/** 標示「這是示範資料」——只在示範模式顯示 */
export function PrototypeBadge({ className }: { className?: string }) {
  if (isSupabaseConfigured) return null;
  return (
    <span
      className={cn("inline-flex items-center rounded-full bg-sun-100 px-2 py-0.5 text-[11px] font-medium text-sun-700", className)}
      title="Phase 1 UI Prototype：資料只存在你的瀏覽器，尚未連接資料庫"
    >
      示範資料
    </span>
  );
}
