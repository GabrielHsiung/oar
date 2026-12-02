import { cn } from "@/lib/cn";

/**
 * 依序浮現的容器：直接子元素每個晚 35ms 淡入上移（最多錯開到第 9 個）。
 *   <Stagger as="ul" className="space-y-3">{items.map(...)}</Stagger>
 * 想自己控制順序：子元素加 style={stagger(n)}。
 * 不用容器也可以：任何元素加 className="anim-in" 就會進場，並依兄弟順序自動錯開。
 */
export function Stagger({
  as: As = "div",
  className,
  children,
  ...rest
}: {
  as?: "div" | "ul" | "ol" | "section";
  className?: string;
  children: React.ReactNode;
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <As className={cn("stagger", className)} {...rest}>
      {children}
    </As>
  );
}

/** 指定進場順序：style={stagger(3)} */
export function stagger(i: number): React.CSSProperties {
  return { "--i": i } as React.CSSProperties;
}
