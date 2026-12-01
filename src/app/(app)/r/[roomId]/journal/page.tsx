"use client";

import { BookHeart } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { DeleteJournalSheet } from "@/components/journal/DeleteJournalSheet";
import { JournalComposer } from "@/components/journal/JournalComposer";
import { JournalDateStrip } from "@/components/journal/JournalDateStrip";
import { dayLabel, JournalList } from "@/components/journal/JournalList";
import { TodayPrompt } from "@/components/journal/TodayPrompt";
import { Button } from "@/components/ui/Button";
import { Divider, EmptyState, Page, PageHeader, PrototypeBadge, Section } from "@/components/ui/Layout";
import { Segmented } from "@/components/ui/Segmented";
import { todayKey } from "@/lib/dates";
import { getRoom, visibleJournal } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { DateKey, JournalEntry } from "@/lib/types";

type Tab = "room" | "mine";

export default function JournalPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const { state } = usePrototype();
  const [tab, setTab] = useState<Tab>("room");
  const [day, setDay] = useState<DateKey | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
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

  const openNew = () => {
    setEditing(null);
    setComposerOpen(true);
  };
  const openEdit = (e: JournalEntry) => {
    setEditing(e);
    setComposerOpen(true);
  };

  return (
    <Page>
      <PageHeader title="同行日誌" subtitle={room.name} right={<PrototypeBadge />} />

      <Section title="今天的紀錄" className="pt-2">
        <TodayPrompt writtenToday={writtenToday} onWrite={openNew} />
      </Section>

      <Divider />

      <Section>
        <Segmented
          label="日誌分類"
          value={tab}
          onChange={setTab}
          options={[
            { value: "room", label: "房間共享" },
            { value: "mine", label: "我的紀錄" },
          ]}
        />
        <p className="mt-2 text-[13px] text-ink-500">
          {tab === "room" ? "大家願意分享給房間的紀錄。" : "你寫過的所有紀錄；有鎖頭的只有你看得到。"}
        </p>

        <div className="mt-3">
          <JournalDateStrip start={room.startDate} end={room.endDate} marked={marked} selected={selectedDay} onSelect={setDay} />
        </div>

        {selectedDay && (
          <div className="mt-2 flex items-center justify-between text-[13px] text-ink-500">
            <span>只看 {dayLabel(selectedDay, today)}</span>
            <button type="button" onClick={() => setDay(null)} className="text-sea-600 hover:underline">
              看全部
            </button>
          </div>
        )}

        <div className="mt-4">
          {shown.length ? (
            <JournalList state={state} entries={shown} onEdit={openEdit} onDelete={setDeleting} />
          ) : (
            <EmptyState
              icon={<BookHeart size={32} />}
              title={tab === "room" ? "還沒有人分享紀錄" : "還沒有你的紀錄"}
              body={tab === "room" ? "想分享的時候，寫的時候選「房間共享」就好。" : "想寫的時候再寫就好，不用每天都寫。"}
              action={
                <Button variant="secondary" size="sm" onClick={openNew}>
                  寫一則
                </Button>
              }
            />
          )}
        </div>
      </Section>

      <JournalComposer open={composerOpen} onClose={() => setComposerOpen(false)} roomId={roomId} editing={editing} />
      <DeleteJournalSheet entry={deleting} onClose={() => setDeleting(null)} />
    </Page>
  );
}
