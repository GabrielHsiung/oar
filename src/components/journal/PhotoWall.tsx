"use client";

/* eslint-disable @next/next/no-img-element -- 簽名網址與 data URL 不適合 next/image */
import { CalendarDays, ChevronLeft, ChevronRight, ImageIcon, ListChecks, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { EmptyArt } from "@/components/art";
import { TYPE_ICON } from "@/components/tasks/meta";
import { Card, IconTile, Pill } from "@/components/ui/App";
import { Avatar } from "@/components/ui/Avatar";
import { formatClock, todayKey } from "@/lib/dates";
import { usePhotoUrl } from "@/lib/photos";
import { getProfile } from "@/lib/selectors";
import type { ID, PrototypeState } from "@/lib/types";
import { dayLabel } from "./JournalList";
import { itemPhoto, recordAmount, type TimelineItem } from "./timeline";

type PhotoItem = TimelineItem & { photo: string };

/** 三欄照片牆（行動紀錄與心得的照片）；點開看大圖，下方顯示當天、作者與任務 */
export function PhotoWall({ state, roomId, items }: { state: PrototypeState; roomId: ID; items: TimelineItem[] }) {
  const photos = items.flatMap((it): PhotoItem[] => {
    const photo = itemPhoto(it);
    return photo ? [{ ...it, photo }] : [];
  });
  const [open, setOpen] = useState<number | null>(null);

  if (!photos.length) {
    return (
      <Card className="flex flex-col items-center py-6 text-center">
        <EmptyArt kind="photos" className="w-40" />
        <p className="mt-2 text-[15px] font-semibold text-ink-900">還沒有照片</p>
        <p className="mt-1 text-[13px] text-ink-500">寫心得或完成任務時可以順手拍一張</p>
        <Link
          href={`/r/${roomId}/tasks`}
          className="mt-4 inline-flex h-12 items-center gap-2 rounded-full bg-sea-500 px-5 text-[15px] font-semibold text-white shadow-[var(--shadow-card)] transition-transform active:scale-95"
        >
          <ListChecks size={19} />
          去任務
        </Link>
      </Card>
    );
  }

  return (
    <>
      <ul className="grid grid-cols-3 gap-1.5" aria-label="照片牆">
        {photos.map((p, i) => (
          <li key={p.id}>
            <Thumb refValue={p.photo} label={`${getProfile(state, p.userId)?.displayName ?? "成員"}・${p.kind === "record" ? p.task.title : "心得"}`} onClick={() => setOpen(i)} />
          </li>
        ))}
      </ul>
      {open !== null && photos[open] && (
        <PhotoViewer
          state={state}
          item={photos[open]}
          index={open}
          total={photos.length}
          onClose={() => setOpen(null)}
          onMove={(d) => setOpen((v) => (v === null ? v : (v + d + photos.length) % photos.length))}
        />
      )}
    </>
  );
}

function Thumb({ refValue, label, onClick }: { refValue: string; label: string; onClick: () => void }) {
  const url = usePhotoUrl(refValue);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`放大照片：${label}`}
      className="block aspect-square w-full overflow-hidden rounded-2xl bg-sand-200 transition-transform active:scale-[0.97]"
    >
      {url ? (
        <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-ink-300">
          <ImageIcon size={22} aria-hidden />
        </span>
      )}
    </button>
  );
}

function PhotoViewer({
  state,
  item,
  index,
  total,
  onClose,
  onMove,
}: {
  state: PrototypeState;
  item: PhotoItem;
  index: number;
  total: number;
  onClose: () => void;
  onMove: (delta: number) => void;
}) {
  const url = usePhotoUrl(item.photo);
  const author = getProfile(state, item.userId);
  const name = author?.displayName ?? "成員";
  const mine = item.userId === state.currentUserId;
  const rec = item.kind === "record" ? item : null;
  const type = rec ? TYPE_ICON[rec.task.trackingType] : null;
  const amount = rec ? recordAmount(rec.record, rec.task) : null;
  const note = (rec ? rec.record.note : item.kind === "journal" ? item.entry.content : "").trim();
  const title = rec ? rec.task.title : "心得";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") onMove(-1);
      if (e.key === "ArrowRight") onMove(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onMove]);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="照片" className="fixed inset-0 z-[60] flex flex-col bg-ink-900/95 text-white">
      <div className="flex items-center justify-between px-4 pt-4">
        <Pill icon={CalendarDays} className="bg-white/15 text-white">
          {dayLabel(item.date, todayKey())}
        </Pill>
        <button
          type="button"
          aria-label="關閉"
          onClick={onClose}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 transition-transform active:scale-95"
        >
          <X size={22} />
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center p-4" onClick={onClose}>
        {url ? (
          <img src={url} alt={note || `${title}的照片`} className="max-h-full max-w-full rounded-2xl object-contain" onClick={(e) => e.stopPropagation()} />
        ) : (
          <ImageIcon size={40} className="text-white/40" aria-hidden />
        )}
        {total > 1 && (
          <>
            <NavButton side="left" onClick={() => onMove(-1)} />
            <NavButton side="right" onClick={() => onMove(1)} />
          </>
        )}
      </div>

      <div className="mx-auto w-full max-w-md px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="rounded-3xl bg-white/10 p-4">
          <div className="flex items-center gap-3">
            <Avatar name={name} tone={author?.avatarTone ?? "sand"} photo={author?.avatarPhoto} size="md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold">{mine ? `${name}（我）` : name}</p>
              <p className="tabular text-[12px] text-white/70">{formatClock(item.at)}</p>
            </div>
            {total > 1 && (
              <span className="tabular shrink-0 text-[12px] text-white/70">
                {index + 1} / {total}
              </span>
            )}
          </div>
          {rec && type && (
            <div className="mt-3 flex items-center gap-2.5">
              <IconTile icon={type.icon} tone={type.tone} size="sm" />
              <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{title}</span>
              {amount && <span className="tabular shrink-0 text-[15px] font-bold">{amount}</span>}
            </div>
          )}
          {note && <p className="mt-2 line-clamp-3 text-[14px] leading-relaxed break-words whitespace-pre-wrap text-white/85">{note}</p>}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function NavButton({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={side === "left" ? "上一張" : "下一張"}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`absolute top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 transition-transform active:scale-95 ${side === "left" ? "left-3" : "right-3"}`}
    >
      <Icon size={24} />
    </button>
  );
}
