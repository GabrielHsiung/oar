/**
 * 介紹頁用的照片（mobile/assets/onboarding/photo-1.jpg … photo-8.jpg）。
 * 想換成真的照片：把新照片存成同樣的檔名丟進 mobile/assets/onboarding/ 覆蓋就好（正方形、720×720 左右、JPEG），
 * 不用改程式；每一格的說明文字在 src/i18n/locales/*\/onboarding.ts 的 wall* 字串。詳見 assets/onboarding/README.md。
 * 現在的圖是 mobile/scripts/gen-onboarding-photos.py 用程式畫的（沒有人臉）。
 */
/* eslint-disable @typescript-eslint/no-require-imports */
export const ONBOARDING_PHOTOS = {
  /** 早上的咖啡＋筆記本（出發） */
  coffee: require("../../../assets/onboarding/photo-1.jpg") as number,
  /** 清晨的跑道（出發） */
  track: require("../../../assets/onboarding/photo-2.jpg") as number,
  /** 山頂插旗、雲海（抵達） */
  summit: require("../../../assets/onboarding/photo-3.jpg") as number,
  /** 夜裡寫程式（出發） */
  laptop: require("../../../assets/onboarding/photo-4.jpg") as number,
  /** 陽光下打開的書（抵達） */
  book: require("../../../assets/onboarding/photo-5.jpg") as number,
  /** 海邊夕陽、收工（抵達） */
  sunset: require("../../../assets/onboarding/photo-6.jpg") as number,
  /** 林間步道（出發） */
  forest: require("../../../assets/onboarding/photo-7.jpg") as number,
  /** 窗邊盆栽＋筆記本（抵達） */
  plant: require("../../../assets/onboarding/photo-8.jpg") as number,
};
/* eslint-enable @typescript-eslint/no-require-imports */

export type OnboardingPhoto = keyof typeof ONBOARDING_PHOTOS;
