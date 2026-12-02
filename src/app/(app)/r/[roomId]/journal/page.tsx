"use client";

import { CalendarDays, ListChecks, NotebookPen, X } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EmptyArt } from "@/components/art";
import { DeleteJournalSheet } from "@/components/journal/DeleteJournalSheet";
import { JournalComposer } from "@/components/journal/JournalComposer";
import { JournalDateStrip } from "@/components/journal/JournalDateStrip";
import { dayLabel, JournalList } from "@/components/journal/JournalList";
import { JournalTabs, type JournalTab } from "@/components/journal/JournalTabs";
import { PhotoWall } from "@/components/journal/PhotoWall";
import type { JournalPrompt } from "@/components/journal/prompts";
import { groupByDay, timelineItems } from "@/components/journal/timeline";
import { TodayPrompt } from "@/components/journal/TodayPrompt";
import { AppBar, Card, CircleButton, Pill } from "@/components/ui/App";
import { Page, PrototypeBadge } from "@/components/ui/Layout";
import { todayKey } from "@/lib/dates";
import { getRoom, visibleJournal } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { DateKey, JournalEntry } from "@/lib/types";

export default function JournalPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const { state } = usePrototype();
  const [tab, setTab] = useState<JournalTab>("room");
  const [day, setDay] = useState<DateKey | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [prompt, setPrompt] = useState<JournalPrompt | null>(null);
  const [editing, setEditing] = useState<JournalEntry | null>(null);
  const [deleting, setDeleting] = useState<JournalEntry | null>(null);

  const room = getRoom(state, roomId);
  if (!room) return null;

  const me = state.currentUserId;
  const today = todayKey();
  // 心得＋有備註／照片的行動紀錄，依分頁篩選
  const items = timelineItems(state, roomId, tab);
  const marked = new Set(items.map((it) => it.date));
  const selectedDay = day && marked.has(day) ? day : null;
  const shown = selectedDay ? items.filter((it) => it.date === selectedDay) : items;
  const writtenToday = visibleJournal(state, roomId).filter((j) => j.userId === me && j.entryDate === today).length;

  const openNew = (p?: JournalPrompt) => {
    setEditing(null);
    setPrompt(p ?? null);
    setComposerOpen(true);
  };
  const openEdit = (e: JournalEntry) => {
    setEditing(e);
    setPrompt(null);
    setComposerOpen(true);
  };

  return (
    <Page className="pb-8">
      <AppBar
        title="日誌"
        subtitle={room.name}
        actions={
          <>
            <PrototypeBadge />
            <CircleButton icon={NotebookPen} label="寫心得" tone="sea" onClick={() => openNew()} />
          </>
        }
      />

      <div className="space-y-3">
        <TodayPrompt writtenToday={writtenToday} onWrite={openNew} />

        <JournalTabs value={tab} onChange={setTab} />

        <Card className="overflow-hidden px-4 py-3">
          <JournalDateStrip start={room.startDate} end={room.endDate ?? todayKey()} marked={marked} selected={selectedDay} onSelect={setDay} />
        </Card>

        {selectedDay && (
          <div className="flex flex-wrap items-center gap-2 px-1">
            <button
              type="button"
              onClick={() => setDay(null)}
              aria-label={`只看 ${dayLabel(selectedDay, today)}，點一下看全部`}
              className="transition-transform active:scale-95"
            >
              <Pill icon={CalendarDays} tone="sea" className="h-8 gap-1.5 pr-2">
                {dayLabel(selectedDay, today)}
                <X size={14} strokeWidth={2.6} aria-hidden />
              </Pill>
            </button>
          </div>
        )}

        {tab === "photos" ? (
          <PhotoWall state={state} roomId={roomId} items={shown} />
        ) : shown.length ? (
          <JournalList state={state} roomId={roomId} days={groupByDay(shown)} onEdit={openEdit} onDelete={setDeleting} />
        ) : (
          <Card className="flex flex-col items-center py-6 text-center">
            <EmptyArt kind="journal" className="w-40" />
            <p className="mt-2 text-[15px] font-semibold text-ink-900">{tab === "room" ? "還沒有人分享" : "還沒有你的紀錄"}</p>
            <p className="mt-1 text-[13px] text-ink-500">寫心得，或完成任務時留句話</p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => openNew()}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-sea-500 px-5 text-[15px] font-semibold text-white shadow-[var(--shadow-card)] transition-transform active:scale-95"
              >
                <NotebookPen size={19} />
                寫心得
              </button>
              <Link
                href={`/r/${roomId}/tasks`}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-sand-100 px-5 text-[15px] font-semibold text-ink-700 transition-transform active:scale-95"
              >
                <ListChecks size={19} />
                任務
              </Link>
            </div>
          </Card>
        )}
      </div>

      <JournalComposer open={composerOpen} onClose={() => setComposerOpen(false)} roomId={roomId} editing={editing} prompt={prompt} />
      <DeleteJournalSheet entry={deleting} onClose={() => setDeleting(null)} />
    </Page>
  );
}
