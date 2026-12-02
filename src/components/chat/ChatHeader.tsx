import { MessageCircle } from "lucide-react";
import { IconTile } from "@/components/ui/App";
import { Avatar } from "@/components/ui/Avatar";
import type { MemberWithProfile } from "@/lib/selectors";

/** 聊天頁精簡頂部列：房名＋成員頭像疊圖（最多 4 個＋「+N」） */
export function ChatHeader({ roomName, members }: { roomName: string; members: MemberWithProfile[] }) {
  const shown = members.slice(0, 4);
  const more = members.length - shown.length;
  return (
    <header className="sticky top-0 z-20 -mx-5 flex items-center gap-3 border-b border-line/60 bg-mist/90 px-5 py-2.5 backdrop-blur">
      <IconTile icon={MessageCircle} tone="sea" size="sm" />
      <h1 className="min-w-0 flex-1 truncate text-lg font-bold text-ink-900">{roomName}</h1>
      <div className="flex items-center" aria-label={`${members.length} 位成員`} role="img">
        {shown.map((m, i) => (
          <Avatar
            key={m.userId}
            name={m.profile.displayName}
            tone={m.profile.avatarTone}
            size="sm"
            className={i > 0 ? "-ml-2 rounded-full ring-2 ring-mist" : "rounded-full ring-2 ring-mist"}
          />
        ))}
        {more > 0 && (
          <span className="tabular -ml-2 inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-sand-200 px-1.5 text-[11px] font-semibold text-ink-700 ring-2 ring-mist">
            +{more}
          </span>
        )}
      </div>
    </header>
  );
}
