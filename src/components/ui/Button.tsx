import Link from "next/link";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "success" | "danger";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sea-500 disabled:cursor-not-allowed disabled:opacity-50 select-none";

const variants: Record<Variant, string> = {
  primary: "bg-sea-500 text-white hover:bg-sea-600 active:bg-sea-700",
  secondary: "bg-white text-ink-900 ring-1 ring-line hover:bg-sand-100 active:bg-sand-200",
  ghost: "text-sea-600 hover:bg-sea-50 active:bg-sea-100",
  success: "bg-leaf-500 text-white hover:bg-leaf-600",
  danger: "bg-white text-coral-400 ring-1 ring-coral-100 hover:bg-coral-100",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3 text-sm",
  md: "h-11 px-4 text-[15px]",
  lg: "h-13 px-5 text-base",
};

interface CommonProps {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  className?: string;
  children: React.ReactNode;
}

type ButtonProps = CommonProps & React.ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined };
type LinkProps = CommonProps & { href: string; onClick?: () => void };

/** 主要按鈕。給 href 會變成連結。 */
export function Button(props: ButtonProps | LinkProps) {
  const { variant = "primary", size = "md", block, className, children } = props;
  const cls = cn(base, variants[variant], sizes[size], block && "w-full", className);
  if (props.href !== undefined) {
    return (
      <Link href={props.href} className={cls} onClick={props.onClick}>
        {children}
      </Link>
    );
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { variant: _v, size: _s, block: _b, className: _c, children: _ch, type = "button", ...rest } = props;
  return (
    <button type={type} className={cls} {...rest}>
      {children}
    </button>
  );
}

/** 只有圖示的按鈕，一定要給 label（無障礙） */
export function IconButton({
  label,
  className,
  children,
  ...rest
}: { label: string; children: React.ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-10 w-10 items-center justify-center rounded-full text-ink-700 transition-colors hover:bg-sand-100 active:bg-sand-200 focus-visible:outline-2 focus-visible:outline-sea-500",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
