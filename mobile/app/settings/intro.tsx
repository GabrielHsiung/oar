import { router } from "expo-router";
import { Onboarding } from "@/features/onboarding/Onboarding";
import { goBack } from "@/features/settings/ui";

/** 設定 › 關於拍拍 ›「看看拍拍怎麼玩」：再看一次介紹 */
export default function IntroReplay() {
  return <Onboarding mode="replay" onDone={() => (router.canGoBack() ? router.back() : goBack())} />;
}
