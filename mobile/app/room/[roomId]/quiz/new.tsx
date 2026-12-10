import { useLocalSearchParams } from "expo-router";
import { QuizBuilder } from "@/features/quiz/QuizBuilder";

/** 出小測驗／反思題（只有房主） */
export default function NewQuizRoute() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  return <QuizBuilder roomId={roomId} />;
}
