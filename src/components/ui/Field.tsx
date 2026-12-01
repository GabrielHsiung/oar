import { cn } from "@/lib/cn";

const control =
  "w-full rounded-xl bg-white px-3.5 text-[15px] text-ink-900 ring-1 ring-line placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-sea-400 disabled:bg-sand-100";

/** 欄位外框：標籤＋說明＋錯誤訊息 */
export function Field({
  label,
  hint,
  error,
  htmlFor,
  children,
  className,
}: {
  label: string;
  hint?: string;
  error?: string;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink-900">
        {label}
      </label>
      {hint && <p className="text-[13px] leading-relaxed text-ink-500">{hint}</p>}
      {children}
      {error && <p className="text-[13px] text-coral-400">{error}</p>}
    </div>
  );
}

export function Input({ className, ...rest }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(control, "h-11", className)} {...rest} />;
}

export function Textarea({ className, rows = 3, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={rows} className={cn(control, "py-2.5 leading-relaxed", className)} {...rest} />;
}

export function Select({ className, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(control, "h-11 appearance-none", className)} {...rest}>
      {children}
    </select>
  );
}
