import type { LucideIcon } from "lucide-react";
import { IconTile, type Tone } from "@/components/ui/App";

/** 卡片內標題列：左 IconTile、標題、右側附加 */
export function CardHeader({
  icon,
  tone = "sea",
  title,
  trailing,
}: {
  icon: LucideIcon;
  tone?: Tone;
  title: React.ReactNode;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3">
      <IconTile icon={icon} tone={tone} size="sm" />
      <h2 className="min-w-0 flex-1 truncate text-[16px] font-bold text-ink-900">{title}</h2>
      {trailing}
    </div>
  );
}
