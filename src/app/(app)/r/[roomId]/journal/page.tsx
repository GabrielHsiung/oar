"use client";

import { BookHeart, CalendarDays, Lock, NotebookPen, X } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { DeleteJournalSheet } from "@/components/journal/DeleteJournalSheet";
import { JournalComposer } from "@/components/journal/JournalComposer";
import { JournalDateStrip } from "@/components/journal/JournalDateStrip";
import { dayLabel, JournalList } from "@/components/journal/JournalList";
import { JournalTabs, type JournalTab } from "@/components/journal/JournalTabs";
import type { JournalPrompt } from "@/components/journal/prompts";
import { TodayPrompt } from "@/components/journal/TodayPrompt";
import { AppBar, Card, CircleButton, IconTile, Pill } from "@/components/ui/App";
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
  // visibleJournal 已排除別人的私人日誌
  const all = visibleJournal(state, roomId);
  const tabEntries = tab === "room" ? all.filter((j) => j.visibility === "room") : all.filter((j) => j.userId === me);
  const marked = new Set(tabEntries.map((j) => j.entryDate));
  const selectedDay = day && marked.has(day) ? day : null;
  const shown = selectedDay ? tabEntries.filter((j) => j.entryDate === selectedDay) : tabEntries;
  const writtenToday = all.filter((j) => j.userId === me && j.entryDate === today).length;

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
            <CircleButton icon={NotebookPen} label="寫日誌" tone="sea" onClick={() => openNew()} />
          </>
        }
      />

      <div className="space-y-3">
        <TodayPrompt writtenToday={writtenToday} onWrite={openNew} />

        <JournalTabs value={tab} onChange={setTab} />

        <Card className="overflow-hidden px-4 py-3">
          <JournalDateStrip start={room.startDate} end={room.endDate ?? todayKey()} marked={marked} selected={selectedDay} onSelect={setDay} />
        </Card>

        {(selectedDay || tab === "mine") && (
          <div className="flex flex-wrap items-center gap-2 px-1">
            {selectedDay && (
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
            )}
            {tab === "mine" && (
              <Pill icon={Lock} tone="sand" className="h-8">
                只有你看得到
              </Pill>
            )}
          </div>
        )}

        {shown.length ? (
          <JournalList state={state} entries={shown} onEdit={openEdit} onDelete={setDeleting} />
        ) : (
          <Card className="flex flex-col items-center py-8 text-center">
            <IconTile icon={BookHeart} tone="sea" size="xl" />
            <p className="mt-3 text-[15px] font-semibold text-ink-900">{tab === "room" ? "還沒有人分享" : "還沒有你的紀錄"}</p>
            <p className="mt-1 text-[13px] text-ink-500">想寫的時候再寫就好</p>
            <button
              type="button"
              onClick={() => openNew()}
              className="mt-4 inline-flex h-12 items-center gap-2 rounded-full bg-sea-500 px-5 text-[15px] font-semibold text-white shadow-[var(--shadow-card)] transition-transform active:scale-95"
            >
              <NotebookPen size={19} />
              寫一則
            </button>
          </Card>
        )}
      </div>

      <JournalComposer open={composerOpen} onClose={() => setComposerOpen(false)} roomId={roomId} editing={editing} prompt={prompt} />
      <DeleteJournalSheet entry={deleting} onClose={() => setDeleting(null)} />
    </Page>
  );
}
