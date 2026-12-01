"use client";

import { useParams } from "next/navigation";
import { TasksView } from "@/components/tasks/TasksView";

export default function TasksPage() {
  const { roomId } = useParams<{ roomId: string }>();
  return <TasksView roomId={roomId} />;
}
