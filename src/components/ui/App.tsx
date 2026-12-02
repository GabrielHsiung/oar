/**
 * Design v2 — App 風格的共用積木（見 docs/DESIGN-V2.md）
 * 圖示優先、卡片、進度圓環、大顆可點的方塊。
 */
import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";

export type Tone = "sea" | "leaf" | "sun" | "coral" | "sand" | "ink";

const toneBg: Record<Tone, string> = {
  sea: "bg-sea-100 text-sea-600",
  leaf: "bg-leaf-100 text-leaf-600",
  sun: "bg-sun-100 text-sun-700",
  coral: "bg-coral-100 text-coral-700",
  sand: "bg-sand-200 text-ink-700",
  ink: "bg-ink-900 text-white",
};

const toneSolid: Record<Tone, string> = {
  sea: "bg-sea-500 text-white",
  leaf: "bg-leaf-500 text-white",
  sun: "bg-sun-400 text-white",
  coral: "bg-coral-400 text-white",
  sand: "bg-sand-300 text-ink-900",
  ink: "bg-ink-900 text-white",
};

/** 進場動畫的共用 props：animate=false 關閉；i 指定錯開順序（不給就依兄弟順序自動錯開） */
interface AnimProps {
  animate?: boolean;
  i?: number;
}
function animStyle(i?: number): React.CSSProperties | undefined {
  return i === undefined ? undefined : ({ "--i": i } as React.CSSProperties);
}

/** App 卡片：白底、大圓角、柔和陰影；預設進場時淡入上移（animate={false} 關閉） */
export function Card({
  children,
  className,
  as: As = "div",
  animate = true,
  i,
}: {
  children: React.ReactNode;
  className?: string;
  as?: "div" | "section" | "article" | "li";
} & AnimProps) {
  return (
    <As className={cn("rounded-3xl bg-white p-4 shadow-[var(--shadow-card)]", animate && "anim-in", className)} style={animStyle(i)}>
      {children}
    </As>
  );
}

/** 圓角方塊圖示（squircle）：所有項目都用它當視覺錨點 */
export function IconTile({
  icon: Icon,
  tone = "sea",
  size = "md",
  solid = false,
  className,
}: {
  icon: LucideIcon;
  tone?: Tone;
  size?: "sm" | "md" | "lg" | "xl";
  solid?: boolean;
  className?: string;
}) {
  const s = { sm: "h-8 w-8 rounded-xl", md: "h-11 w-11 rounded-2xl", lg: "h-14 w-14 rounded-[1.25rem]", xl: "h-16 w-16 rounded-[1.4rem]" }[size];
  const i = { sm: 16, md: 22, lg: 26, xl: 30 }[size];
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center", s, solid ? toneSolid[tone] : toneBg[tone], className)} aria-hidden>
      <Icon size={i} strokeWidth={2} />
    </span>
  );
}

/** 進度圓環；children 放在中間（數字或圖示） */
export function ProgressRing({
  ratio,
  size = 56,
  stroke = 6,
  tone = "leaf",
  track = "var(--color-sand-200)",
  label,
  children,
  className,
}: {
  ratio: number;
  size?: number;
  stroke?: number;
  tone?: "leaf" | "sea" | "sun" | "white";
  track?: string;
  label?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, ratio));
  const color = { leaf: "var(--color-leaf-500)", sea: "var(--color-sea-500)", sun: "var(--color-sun-400)", white: "#fff" }[tone];
  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: size, height: size }}
      role={label ? "img" : undefined}
      aria-label={label}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        {p > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            style={{ strokeDasharray: `${c * p} ${c}` }}
            className="ring-grow"
          />
        )}
      </svg>
      <span className="relative flex items-center justify-center">{children}</span>
    </span>
  );
}

/** 大顆動作方塊：圖示＋短標籤，用在快速操作格線 */
export function ActionTile({
  icon,
  label,
  sublabel,
  tone = "sea",
  href,
  onClick,
  disabled,
  className,
  animate = true,
  i,
}: AnimProps & {
  icon: LucideIcon;
  label: string;
  sublabel?: string;
  tone?: Tone;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const inner = (
    <>
      <IconTile icon={icon} tone={tone} size="lg" />
      <span className="mt-2 block text-[14px] font-semibold text-ink-900">{label}</span>
      {sublabel && <span className="block text-[12px] text-ink-500">{sublabel}</span>}
    </>
  );
  const cls = cn(
    "press flex flex-col items-center rounded-3xl bg-white px-2 py-4 text-center shadow-[var(--shadow-card)] disabled:opacity-50",
    animate && "anim-in",
    className,
  );
  if (href)
    return (
      <Link href={href} className={cls} style={animStyle(i)}>
        {inner}
      </Link>
    );
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cls} style={animStyle(i)}>
      {inner}
    </button>
  );
}

/** 統計方塊：圖示＋大數字＋小標籤 */
export function StatTile({
  icon,
  tone = "sea",
  value,
  label,
  className,
  animate = true,
  i,
}: AnimProps & {
  icon: LucideIcon;
  tone?: Tone;
  value: React.ReactNode;
  label: string;
  className?: string;
}) {
  return (
    <div className={cn("rounded-3xl bg-white p-4 shadow-[var(--shadow-card)]", animate && "anim-in", className)} style={animStyle(i)}>
      <IconTile icon={icon} tone={tone} size="sm" />
      <div className="tabular mt-3 text-2xl font-bold leading-none text-ink-900">{value}</div>
      <div className="mt-1 text-[12px] text-ink-500">{label}</div>
    </div>
  );
}

/** 列表列：左圖示、中文字、右側附加；可點 */
export function ListRow({
  icon,
  tone = "sea",
  leading,
  title,
  subtitle,
  trailing,
  href,
  onClick,
  chevron,
  className,
  animate = false,
  i,
}: AnimProps & {
  icon?: LucideIcon;
  tone?: Tone;
  leading?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
  href?: string;
  onClick?: () => void;
  chevron?: boolean;
  className?: string;
}) {
  const inner = (
    <>
      {leading ?? (icon && <IconTile icon={icon} tone={tone} />)}
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[15px] font-semibold text-ink-900">{title}</span>
        {subtitle && <span className="block truncate text-[13px] text-ink-500">{subtitle}</span>}
      </span>
      {trailing}
      {(chevron ?? Boolean(href)) && <ChevronRight size={18} className="shrink-0 text-ink-300" aria-hidden />}
    </>
  );
  const cls = cn("flex w-full items-center gap-3 py-2.5", (href || onClick) && "press-row", animate && "anim-in", className);
  const style = animStyle(i);
  if (href)
    return (
      <Link href={href} className={cls} style={style}>
        {inner}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={cls} style={style}>
        {inner}
      </button>
    );
  return (
    <div className={cls} style={style}>
      {inner}
    </div>
  );
}

/** App 頂部列：大標題、左返回、右側圓形圖示按鈕 */
export function AppBar({
  title,
  subtitle,
  backHref,
  leading,
  actions,
  large = true,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  backHref?: string;
  leading?: React.ReactNode;
  actions?: React.ReactNode;
  large?: boolean;
}) {
  return (
    <header className="flex items-center gap-2 pt-4 pb-3">
      {backHref && (
        <Link
          href={backHref}
          aria-label="返回"
          className="press -ml-1 inline-flex h-12 w-12 items-center justify-center rounded-full bg-white text-ink-700 shadow-[var(--shadow-card)]"
        >
          <ChevronLeft size={22} />
        </Link>
      )}
      {leading}
      <div className="min-w-0 flex-1">
        {subtitle && <p className="truncate text-[12px] font-medium text-ink-500">{subtitle}</p>}
        <h1 className={cn("truncate font-bold text-ink-900", large ? "text-[26px] leading-tight" : "text-lg")}>{title}</h1>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}

/** 圓形圖示按鈕（AppBar 右側、卡片角落） */
export function CircleButton({
  icon: Icon,
  label,
  onClick,
  href,
  tone = "white",
  className,
}: {
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
  href?: string;
  tone?: "white" | "sea" | "leaf";
  className?: string;
}) {
  const cls = cn(
    "press inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full",
    tone === "white" && "bg-white text-ink-700 shadow-[var(--shadow-card)]",
    tone === "sea" && "bg-sea-500 text-white shadow-[var(--shadow-card)]",
    tone === "leaf" && "bg-leaf-500 text-white shadow-[var(--shadow-card)]",
    className,
  );
  if (href)
    return (
      <Link href={href} aria-label={label} title={label} className={cls}>
        <Icon size={20} />
      </Link>
    );
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={cls}>
      <Icon size={20} />
    </button>
  );
}

/** 區塊標題（卡片外） */
export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mt-6 mb-2.5 flex items-center justify-between px-1">
      <h2 className="text-[17px] font-bold text-ink-900">{children}</h2>
      {action}
    </div>
  );
}

/** 圖示＋文字的小膠囊 */
export function Pill({ icon: Icon, children, tone = "sand", className }: { icon?: LucideIcon; children?: React.ReactNode; tone?: Tone; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-medium", toneBg[tone], className)}>
      {Icon && <Icon size={13} strokeWidth={2.4} aria-hidden />}
      {children}
    </span>
  );
}
