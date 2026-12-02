import { Flame, Hand, Sailboat, type LucideIcon } from "lucide-react";
import { EmptyArt } from "@/components/art";

const GREETINGS: { icon: LucideIcon; text: string }[] = [
  { icon: Hand, text: "嗨，大家好！" },
  { icon: Flame, text: "今天一起加油！" },
  { icon: Sailboat, text: "揚帆出發囉" },
];

/** 還沒有訊息：插畫＋一句話＋三個快速打招呼（點了直接送出） */
export function ChatEmpty({ onGreet }: { onGreet: (text: string) => void }) {
  return (
    <div className="flex flex-col items-center pt-10 pb-6 text-center">
      <EmptyArt kind="chat" className="h-40" />
      <p className="mt-5 text-[16px] font-semibold text-ink-900">說聲嗨，替大家打氣吧</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {GREETINGS.map(({ icon: Icon, text }) => (
          <button
            key={text}
            type="button"
            onClick={() => onGreet(text)}
            className="inline-flex h-12 items-center gap-1.5 rounded-full bg-sea-100 px-4 text-[14px] font-semibold text-sea-700 transition-transform active:scale-95"
          >
            <Icon size={18} strokeWidth={2.2} aria-hidden />
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}
