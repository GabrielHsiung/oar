/**
 * 入口流程（首頁、登入、我的房間、加入、建房）專用的 App 風格積木。
 * 只用 token 顏色；大顆可點（≥ 48px）、按壓縮放。
 */
import { Check, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { IconTile, type Tone } from "@/components/ui/App";
import { cn } from "@/lib/cn";

const bigVariants = {
  primary: "bg-sea-500 text-white shadow-[var(--shadow-card)] hover:bg-sea-600",
  secondary: "bg-white text-ink-900 shadow-[var(--shadow-card)] hover:bg-sand-50",
  soft: "bg-sand-100 text-ink-700 hover:bg-sand-200",
  leaf: "bg-leaf-500 text-white shadow-[var(--shadow-card)] hover:bg-leaf-600",
  danger: "bg-coral-400 text-white shadow-[var(--shadow-card)] hover:bg-coral-700",
} as const;

/** 大顆按鈕（56px 高）：給 href 變連結 */
export function BigButton({
  children,
  icon: Icon,
  trailingIcon: Trailing,
  variant = "primary",
  href,
  square,
  className,
  ...rest
}: {
  /** 只有圖示的正方形按鈕（56×56），記得給 aria-label */
  square?: boolean;
  children?: React.ReactNode;
  icon?: LucideIcon;
  trailingIcon?: LucideIcon;
  variant?: keyof typeof bigVariants;
  href?: string;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const cls = cn(
    "inline-flex h-14 items-center justify-center gap-2 rounded-2xl text-base font-semibold transition-transform select-none active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sea-500 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100",
    square ? "w-14 shrink-0" : "px-5",
    bigVariants[variant],
    className,
  );
  const inner = (
    <>
      {Icon && <Icon size={20} aria-hidden />}
      {children}
      {Trailing && <Trailing size={20} aria-hidden />}
    </>
  );
  if (href)
    return (
      <Link href={href} className={cls} aria-label={rest["aria-label"]}>
        {inner}
      </Link>
    );
  return (
    <button type="button" className={cls} {...rest}>
      {inner}
    </button>
  );
}

/** 固定在畫面底部的操作列 */
export function BottomBar({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="pb-safe fixed inset-x-0 bottom-0 z-20 rounded-t-3xl bg-white/95 shadow-[var(--shadow-float)] backdrop-blur">
      <div className={cn("mx-auto flex w-full max-w-lg gap-3 px-5 pt-3", className)}>{children}</div>
    </div>
  );
}

const bigSolid: Record<Tone, string> = {
  sea: "bg-sea-500 text-white",
  leaf: "bg-leaf-500 text-white",
  sun: "bg-sun-400 text-white",
  coral: "bg-coral-400 text-white",
  sand: "bg-sand-300 text-ink-900",
  ink: "bg-ink-900 text-white",
};

/** 80px 的實心大圖示方塊（頁面主視覺） */
export function BigIcon({ icon: Icon, tone = "sea", className }: { icon: LucideIcon; tone?: Tone; className?: string }) {
  return (
    <span
      className={cn("inline-flex h-20 w-20 shrink-0 items-center justify-center rounded-[1.75rem] shadow-[var(--shadow-float)]", bigSolid[tone], className)}
      aria-hidden
    >
      <Icon size={38} strokeWidth={1.9} />
    </span>
  );
}

/** 置中的大圖示＋標題＋一行說明 */
export function Hero({
  icon,
  tone = "sea",
  title,
  line,
  className,
}: {
  icon: LucideIcon;
  tone?: Tone;
  title: React.ReactNode;
  line?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center text-center", className)}>
      <BigIcon icon={icon} tone={tone} />
      <h1 className="mt-5 text-[26px] font-bold leading-tight text-ink-900">{title}</h1>
      {line && <p className="mt-1.5 text-[15px] text-ink-500">{line}</p>}
    </div>
  );
}

const inputBase =
  "w-full rounded-2xl text-base text-ink-900 outline-none placeholder:text-ink-300 focus:ring-2 focus:ring-sea-400 disabled:opacity-60";

/** 左側帶圖示的大輸入框。surface="page" 放在灰底上（白底＋陰影），"card" 放在卡片裡（沙色底） */
export function IconInput({
  icon: Icon,
  surface = "card",
  invalid,
  className,
  ...rest
}: { icon?: LucideIcon; surface?: "page" | "card"; invalid?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="relative">
      {Icon && <Icon size={20} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-300" aria-hidden />}
      <input
        aria-invalid={invalid || undefined}
        className={cn(
          inputBase,
          "h-14",
          Icon ? "pr-4 pl-12" : "px-4",
          surface === "page" ? "bg-white shadow-[var(--shadow-card)]" : "bg-sand-100",
          invalid && "ring-2 ring-coral-400",
          className,
        )}
        {...rest}
      />
    </div>
  );
}

export function TextArea({ className, invalid, ...rest }: { invalid?: boolean } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      aria-invalid={invalid || undefined}
      className={cn(inputBase, "bg-sand-100 px-4 py-3 leading-relaxed", invalid && "ring-2 ring-coral-400", className)}
      {...rest}
    />
  );
}

/** 錯誤訊息（一行） */
export function ErrorText({ children, className }: { children?: React.ReactNode; className?: string }) {
  if (!children) return null;
  return (
    <p role="alert" className={cn("mt-2 text-[13px] text-coral-700", className)}>
      {children}
    </p>
  );
}

/** 卡片內的小標頭：圖示＋標題＋右側附加 */
export function CardHead({
  icon,
  tone = "sea",
  title,
  hint,
  trailing,
  htmlFor,
  id,
}: {
  icon: LucideIcon;
  tone?: Tone;
  title: React.ReactNode;
  hint?: React.ReactNode;
  trailing?: React.ReactNode;
  htmlFor?: string;
  id?: string;
}) {
  const T = htmlFor ? "label" : "p";
  return (
    <div className="mb-3 flex items-center gap-3">
      <IconTile icon={icon} tone={tone} size="sm" />
      <div className="min-w-0 flex-1">
        <T id={id} htmlFor={htmlFor} className="block text-[15px] font-semibold text-ink-900">
          {title}
        </T>
        {hint && <p className="text-[12px] text-ink-500">{hint}</p>}
      </div>
      {trailing}
    </div>
  );
}

/** 單選圖示卡（格線用）：大圖示＋短標籤，選中時海藍框與勾勾 */
export function IconOption({
  icon,
  label,
  selected,
  onSelect,
  tone = "sea",
  compact,
  className,
}: {
  icon: LucideIcon;
  label: string;
  selected: boolean;
  /** 放在卡片裡的小版本（沙色底、無陰影） */
  compact?: boolean;
  onSelect: () => void;
  tone?: Tone;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "relative flex flex-col items-center justify-center gap-1.5 px-1 text-center transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-sea-500",
        compact ? "rounded-2xl bg-sand-50 py-2.5" : "min-h-[5.5rem] rounded-3xl bg-white py-3 shadow-[var(--shadow-card)]",
        selected ? "ring-2 ring-sea-500" : "ring-0",
        className,
      )}
    >
      <IconTile icon={icon} tone={selected ? "sea" : tone} solid={selected} size={compact ? "sm" : "md"} />
      <span className={cn(compact ? "text-[12px] font-semibold" : "text-[13px] font-semibold", selected ? "text-sea-700" : "text-ink-700")}>{label}</span>
      {selected && (
        <span className="absolute top-2 right-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-sea-500 text-white" aria-hidden>
          <Check size={12} strokeWidth={3} />
        </span>
      )}
    </button>
  );
}

/** 大顆單選膠囊（≥ 48px） */
export function BigPills<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode; icon?: LucideIcon }[];
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex flex-wrap gap-2", className)}>
      {options.map((o) => {
        const active = o.value === value;
        const Icon = o.icon;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "tabular inline-flex h-12 items-center gap-1.5 rounded-full px-5 text-[15px] font-semibold transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-sea-500",
              active ? "bg-sea-500 text-white shadow-[var(--shadow-card)]" : "bg-sand-100 text-ink-700",
            )}
          >
            {Icon && <Icon size={18} aria-hidden />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** 大圖示選擇卡：大圖示＋標籤＋（選填）一句說明。用在結束方式、目標模式 */
export function ChoiceCard({
  icon,
  label,
  hint,
  selected,
  onSelect,
  tone = "sea",
  className,
}: {
  icon: LucideIcon;
  label: string;
  hint?: string;
  selected: boolean;
  onSelect: () => void;
  tone?: Tone;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "relative flex min-h-[7.5rem] flex-col items-center justify-center gap-2 rounded-3xl bg-white px-2 py-4 text-center shadow-[var(--shadow-card)] transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-sea-500",
        selected ? "ring-[3px] ring-sea-500" : "ring-0",
        className,
      )}
    >
      <IconTile icon={icon} tone={selected ? "sea" : tone} solid={selected} size="lg" />
      <span className={cn("text-[14px] leading-tight font-bold", selected ? "text-sea-700" : "text-ink-900")}>{label}</span>
      {hint && <span className="text-[12px] leading-snug text-ink-500">{hint}</span>}
      {selected && (
        <span className="absolute top-2.5 right-2.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-sea-500 text-white" aria-hidden>
          <Check size={14} strokeWidth={3} />
        </span>
      )}
    </button>
  );
}
