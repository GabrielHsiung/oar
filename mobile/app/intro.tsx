import { Onboarding } from "@/features/onboarding/Onboarding";
import { markIntroSeen } from "@/features/onboarding/seen";

/**
 * 第一次打開 App（還沒登入、沒看過介紹）：介紹頁。看完或略過 → markIntroSeen()，
 * app/_layout.tsx 的守門會自動換到登入頁。
 */
export default function IntroRoute() {
  return <Onboarding onDone={markIntroSeen} />;
}
