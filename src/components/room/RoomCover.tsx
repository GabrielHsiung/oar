import { BookOpen, Code2, Footprints, Mountain, PenLine, Sailboat } from "lucide-react";
import { cn } from "@/lib/cn";
import type { CoverKey } from "@/lib/types";

/** 房間封面：預設的簡單插圖（PRD §5.1 A） */
export const COVERS: Record<CoverKey, { label: string; Icon: typeof Sailboat; tone: string }> = {
  boat: { label: "航行", Icon: Sailboat, tone: "bg-sea-100 text-sea-600" },
  book: { label: "閱讀", Icon: BookOpen, tone: "bg-sun-100 text-[#9a7420]" },
  run: { label: "運動", Icon: Footprints, tone: "bg-leaf-100 text-leaf-600" },
  code: { label: "專案", Icon: Code2, tone: "bg-sand-200 text-ink-700" },
  pen: { label: "學習", Icon: PenLine, tone: "bg-coral-100 text-[#a85c48]" },
  mountain: { label: "挑戰", Icon: Mountain, tone: "bg-sea-50 text-sea-700" },
};

export function RoomCover({ cover, size = "md", className }: { cover: CoverKey; size?: "sm" | "md" | "lg"; className?: string }) {
  const { Icon, tone } = COVERS[cover] ?? COVERS.boat;
  const s = { sm: "h-9 w-9 rounded-xl", md: "h-12 w-12 rounded-2xl", lg: "h-16 w-16 rounded-2xl" }[size];
  const icon = { sm: 18, md: 22, lg: 28 }[size];
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center", s, tone, className)} aria-hidden>
      <Icon size={icon} strokeWidth={1.8} />
    </span>
  );
}
