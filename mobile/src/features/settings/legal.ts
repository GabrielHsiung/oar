/**
 * 隱私權政策、服務條款（草稿）：和網頁 src/app/legal/{privacy,terms}/page.tsx 同一份內容。
 * App 裡原生顯示（離線也看得到）；「在瀏覽器打開」連到網頁版 /legal/*。改內容時兩邊一起改。
 */
import { localized, tr } from "@/i18n";
export type LegalDoc = "privacy" | "terms";

export interface LegalSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

export const LEGAL: Record<LegalDoc, { title: string; updated: string; path: string; sections: LegalSection[] }> = localized(() => ({
  privacy: {
    title: tr("settings.privacyPolicy"),
    updated: tr("settings.december102026"),
    path: "/legal/privacy",
    sections: [
      {
        heading: tr("settings.whatWeCollect"),
        bullets: [
          tr("settings.accountTheEmailYouSign"),
          tr("settings.profileTheNameAvatarPhoto"),
          tr("settings.whatYouLeaveInJourneys"),
          tr("settings.pushNotificationsWhenYouTurn"),
          tr("settings.feedbackRatingsScreenshotsAndReports"),
        ],
      },
      {
        heading: tr("settings.whoCanSeeIt"),
        bullets: [
          tr("settings.whatsInARoomIs"),
          tr("settings.publicRoomsOnlyShowThe"),
          tr("settings.peopleYouBlockCantSee"),
        ],
      },
      { heading: tr("settings.howWeUseIt"), paragraphs: [tr("settings.onlyToRunPaipaisFeatures")] },
      { heading: tr("settings.whereItsStored"), paragraphs: [tr("settings.dataIsStoredOnThe")] },
      {
        heading: tr("settings.deletingYourData"),
        paragraphs: [tr("settings.youCanDeleteYourAccount")],
      },
      { heading: tr("settings.contactUs"), paragraphs: [tr("settings.ifYouHaveAnyQuestions")] },
    ],
  },
  terms: {
    title: tr("settings.termsOfService"),
    updated: tr("settings.december102026"),
    path: "/legal/terms",
    sections: [
      { heading: tr("settings.whatPaipaiIs"), paragraphs: [tr("settings.paipaiIsAnAppFor")] },
      {
        heading: tr("settings.whenUsingPaipaiPlease"),
        bullets: [tr("settings.onlyUploadPhotosAndContent"), tr("settings.dontPostNudityViolenceHarassment"), tr("settings.respectEveryoneInTheRoom")],
      },
      { heading: tr("settings.whatWellDo"), paragraphs: [tr("settings.wellLookIntoReportsAs")] },
      { heading: tr("settings.yourContent"), paragraphs: [tr("settings.whatYouUploadIsStill")] },
      { heading: tr("common.paipaiPlus"), paragraphs: [tr("settings.plusIsntOpenForSubscriptions")] },
      { heading: tr("settings.changesToTheService"), paragraphs: [tr("settings.paipaiIsStillInActive")] },
    ],
  },
}));

export const isLegalDoc = (v: unknown): v is LegalDoc => v === "privacy" || v === "terms";
