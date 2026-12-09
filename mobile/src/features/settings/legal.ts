/**
 * 隱私權政策、服務條款（草稿）：和網頁 src/app/legal/{privacy,terms}/page.tsx 同一份內容。
 * App 裡原生顯示（離線也看得到）；「在瀏覽器打開」連到網頁版 /legal/*。改內容時兩邊一起改。
 */
export type LegalDoc = "privacy" | "terms";

export interface LegalSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

export const LEGAL: Record<LegalDoc, { title: string; updated: string; path: string; sections: LegalSection[] }> = {
  privacy: {
    title: "隱私權政策",
    updated: "2026 年 12 月 10 日",
    path: "/legal/privacy",
    sections: [
      {
        heading: "我們收集哪些資料",
        bullets: [
          "帳號：登入用的 Email（或 Google 帳號的 Email）。",
          "個人資料：你填的名字、頭像照片、一句話介紹、時區與相框等設定。",
          "你在旅程裡留下的內容：紀錄、計時、照片、心得、聊天訊息、留言與表情回應。",
          "推播：你開啟推播時，裝置的推播憑證（用來把通知送到你的手機）。",
          "你主動送出的意見回饋、評分、截圖與檢舉內容，以及 App 版本和平台（網頁／iOS／Android）。",
        ],
      },
      {
        heading: "誰看得到",
        bullets: [
          "房間裡的內容只有同一個房間的成員看得到；設為「私人」的心得和任務只有你自己看得到。",
          "公開房間只會在「探索」顯示房間名稱、說明與人數，不會公開成員的紀錄。",
          "你封鎖的人看不到你的照片、留言和限時動態。",
        ],
      },
      { heading: "我們怎麼使用", paragraphs: ["只用來提供拍拍的功能（同步、通知、提醒），以及修問題、改善 App。我們不賣資料、不放廣告、不把你的資料拿去訓練模型。"] },
      { heading: "資料存在哪裡", paragraphs: ["資料存放在我們使用的雲端服務（Supabase）上，照片放在私人空間，只能用短時間有效的網址讀取。"] },
      {
        heading: "刪除你的資料",
        paragraphs: ["隨時可以在「設定 › 刪除帳號」刪除帳號。你的個人資料、紀錄、照片、心得和留言會一起永久刪除；你開的房間如果還有其他成員，會交給最早加入的成員繼續。"],
      },
      { heading: "聯絡我們", paragraphs: ["有任何問題，可以在「設定 › 意見回饋」告訴我們。正式的聯絡信箱會在上架前公布。"] },
    ],
  },
  terms: {
    title: "服務條款",
    updated: "2026 年 12 月 10 日",
    path: "/legal/terms",
    sections: [
      { heading: "拍拍是什麼", paragraphs: ["拍拍是讓朋友一起養成習慣的 App：建立旅程、計時、拍照打卡、互相加油。"] },
      {
        heading: "使用拍拍時，請你",
        bullets: ["只上傳你有權分享的照片和內容。", "不張貼裸露、暴力、騷擾、仇恨或垃圾訊息，也不冒充別人。", "尊重房間裡的每個人。看到不舒服的內容，可以檢舉或封鎖。"],
      },
      { heading: "我們會怎麼處理", paragraphs: ["收到檢舉後我們會盡快查看。違反規則的內容可能會被移除，情節嚴重的帳號可能會被停用。"] },
      { heading: "你的內容", paragraphs: ["你上傳的內容還是屬於你。你只是授權我們為了提供服務而儲存、顯示給你房間裡的成員看。"] },
      { heading: "拍拍 Plus", paragraphs: ["Plus 目前還沒開放訂閱。開放時會另外說明價格、續訂與取消方式，不會自動扣款。"] },
      { heading: "服務變動", paragraphs: ["拍拍還在持續開發中，功能可能調整。重大變更會在 App 裡通知你。"] },
    ],
  },
};

export const isLegalDoc = (v: unknown): v is LegalDoc => v === "privacy" || v === "terms";
