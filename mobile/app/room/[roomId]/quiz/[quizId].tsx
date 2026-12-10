import { useLocalSearchParams } from "expo-router";
import { QuizScreen } from "@/features/quiz/QuizScreen";

/** 小測驗：作答／結果（房主多「全員結果」） */
export default function QuizRoute() {
  const { roomId, quizId } = useLocalSearchParams<{ roomId: string; quizId: string }>();
  return <QuizScreen roomId={roomId} quizId={quizId} />;
}
