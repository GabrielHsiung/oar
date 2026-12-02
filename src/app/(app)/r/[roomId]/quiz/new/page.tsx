"use client";

import { ShieldCheck } from "lucide-react";
import { useParams } from "next/navigation";
import { QuizBuilder } from "@/components/quiz/QuizBuilder";
import { AppBar } from "@/components/ui/App";
import { Button } from "@/components/ui/Button";
import { EmptyState, Page, PrototypeBadge } from "@/components/ui/Layout";
import { resolveWeek, weekNumber } from "@/components/review/compute";
import { getRoom, isAdmin } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";

/** 出題（只有房主） */
export default function NewQuizPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const { state } = usePrototype();
  const room = getRoom(state, roomId);
  if (!room) return null;
  const back = `/r/${roomId}/review`;
  const { weeks, week } = resolveWeek(state, roomId, null);

  if (!isAdmin(state, roomId)) {
    return (
      <Page>
        <AppBar backHref={back} title="出題" subtitle={room.name} large={false} />
        <EmptyState
          icon={<ShieldCheck size={36} />}
          title="出題是房主的小任務"
          body="想到好問題的話，在聊天室跟房主說一聲，下次就能一起回顧！"
          action={<Button href={back}>回到每週回顧</Button>}
        />
      </Page>
    );
  }

  return (
    <Page>
      <AppBar backHref={back} title="出小測驗／反思題" subtitle={room.name} large={false} actions={<PrototypeBadge />} />
      <QuizBuilder roomId={roomId} weekNo={week ? weekNumber(weeks, week) : 1} />
    </Page>
  );
}
