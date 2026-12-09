"use client";

/**
 * 設定頁的積木（像 iOS「設定」）：
 * - SettingsGroup：小小的灰色標題＋白色圓角清單＋（選填）灰色說明
 * - SettingsRow：左邊彩色小方塊圖示、標題、右邊數值、箭頭；可以是連結或按鈕
 * - SettingsPage：子頁（左上返回、大標題），像 iOS 往右推進一頁
 * 列與列之間的分隔線從文字開始（不穿過圖示），跟系統設定一樣。
 */
import { Check, ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Children, Fragment, isValidElement } from "react";
import { Page } from "@/components/ui/Layout";
import { cn } from "@/lib/cn";

export type RowColor = "sea" | "sky" | "leaf" | "sun" | "coral" | "ink" | "gray";

const COLOR: Record<RowColor, string> = {
  sea: "bg-sea-500 text-white",
  sky: "bg-sea-300 text-white",
  leaf: "bg-leaf-500 text-white",
  sun: "bg-sun-400 text-ink-900",
  coral: "bg-coral-400 text-white",
  ink: "bg-ink-900 text-sun-400",
  gray: "bg-ink-300 text-white",
};

/** 彩色小方塊圖示（30px，iOS 設定那種） */
export function RowIcon({ icon: Icon, color = "sea", className }: { icon: LucideIcon; color?: RowColor; className?: string }) {
  return (
    <span className={cn("inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[9px]", COLOR[color], className)} aria-hidden>
      <Icon size={17} strokeWidth={2.3} />
    </span>
  );
}

export function SettingsGroup({
  title,
  footer,
  children,
  className,
}: {
  title?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const items = Children.toArray(children).filter(isValidElement);
  return (
    <section className={cn("mt-7", className)}>
      {title && <h2 className="mb-1.5 px-4 text-[13px] font-medium text-ink-500">{title}</h2>}
      <div className="overflow-hidden rounded-[1.25rem] bg-white shadow-[var(--shadow-card)]">
        {items.map((child, i) => (
          <Fragment key={child.key ?? i}>
            {i > 0 && <div className="ml-[3.6rem] h-px bg-line" aria-hidden />}
            {child}
          </Fragment>
        ))}
      </div>
      {footer && <p className="mt-2 px-4 text-[13px] leading-relaxed text-ink-500">{footer}</p>}
    </section>
  );
}

/** 單獨的小標題（下面接的是自帶卡片的元件，例如推播設定） */
export function GroupTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-7 mb-1.5 px-4 text-[13px] font-medium text-ink-500">{children}</h2>;
}

/** 單獨的灰色說明 */
export function GroupFooter({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 px-4 text-[13px] leading-relaxed text-ink-500">{children}</p>;
}

export function SettingsRow({
  icon,
  color = "sea",
  title,
  subtitle,
  value,
  trailing,
  href,
  onClick,
  chevron,
  tone = "default",
  disabled,
  className,
}: {
  icon?: LucideIcon;
  color?: RowColor;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** 右邊的灰字（目前的設定） */
  value?: React.ReactNode;
  trailing?: React.ReactNode;
  href?: string;
  onClick?: () => void;
  /** 預設：有 href 或 onClick 就顯示 */
  chevron?: boolean;
  /** danger＝紅字（登出、刪除）；center＝置中的動作列 */
  tone?: "default" | "danger" | "center-danger";
  disabled?: boolean;
  className?: string;
}) {
  const center = tone === "center-danger";
  const showChevron = chevron ?? (Boolean(href) || (Boolean(onClick) && !center && tone !== "danger"));
  const inner = (
    <>
      {icon && !center && <RowIcon icon={icon} color={color} />}
      <span className={cn("min-w-0 flex-1", center ? "text-center" : "text-left")}>
        <span
          className={cn(
            "block truncate text-[16px] leading-snug",
            tone === "default" ? "text-ink-900" : "font-medium text-coral-700",
          )}
        >
          {title}
        </span>
        {subtitle && <span className="mt-0.5 block text-[13px] leading-snug text-ink-500">{subtitle}</span>}
      </span>
      {value != null && <span className="max-w-[45%] shrink-0 truncate text-[15px] text-ink-500">{value}</span>}
      {trailing}
      {showChevron && <ChevronRight size={18} strokeWidth={2.4} className="-mr-1 shrink-0 text-ink-300" aria-hidden />}
    </>
  );
  const cls = cn(
    "flex min-h-[3.25rem] w-full items-center gap-3 px-4 py-2.5 transition-colors",
    (href || onClick) && !disabled && "active:bg-sand-100",
    disabled && "opacity-50",
    className,
  );
  if (href && !disabled)
    return (
      <Link href={href} className={cls}>
        {inner}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} disabled={disabled} className={cls}>
        {inner}
      </button>
    );
  return <div className={cls}>{inner}</div>;
}

/** 單選列（語言、時區、相框以外的清單）：右邊打勾 */
export function ChoiceRow({
  title,
  subtitle,
  selected,
  onSelect,
  trailing,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  selected: boolean;
  onSelect: () => void;
  trailing?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className="flex min-h-[3.25rem] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors active:bg-sand-100"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[16px] leading-snug text-ink-900">{title}</span>
        {subtitle && <span className="mt-0.5 block truncate text-[13px] text-ink-500">{subtitle}</span>}
      </span>
      {trailing}
      <span className="inline-flex w-6 shrink-0 justify-end text-sea-500" aria-hidden>
        {selected && <Check size={20} strokeWidth={2.8} />}
      </span>
    </button>
  );
}

/** 設定的子頁：左上「‹ 返回」、大標題，內容用 SettingsGroup 排 */
export function SettingsPage({
  title,
  back = "/me",
  backLabel = "設定",
  children,
  className,
}: {
  title: string;
  back?: string;
  backLabel?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Page className={cn("pb-16", className)}>
      <header className="pt-[max(env(safe-area-inset-top),0.75rem)]">
        <Link
          href={back}
          className="-ml-2 inline-flex h-11 items-center gap-0.5 rounded-full pr-3 pl-1 text-[16px] font-medium text-sea-600 active:opacity-60"
        >
          <ChevronLeft size={24} strokeWidth={2.4} aria-hidden />
          {backLabel}
        </Link>
        <h1 className="mt-1 px-1 text-[30px] leading-tight font-black text-ink-900">{title}</h1>
      </header>
      {children}
    </Page>
  );
}
