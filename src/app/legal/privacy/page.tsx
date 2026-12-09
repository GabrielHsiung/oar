import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = { title: "隱私權政策（草稿）・拍拍" };

/** 隱私權政策（草稿）：照實寫出拍拍現在收集什麼、給誰看、怎麼刪 */
export default function PrivacyPage() {
  return (
    <LegalPage title="隱私權政策" updated="2026 年 12 月 10 日">
      <section>
        <h2>我們收集哪些資料</h2>
        <ul>
          <li>帳號：登入用的 Email（或 Google 帳號的 Email）。</li>
          <li>個人資料：你填的名字、頭像照片、一句話介紹、時區與相框等設定。</li>
          <li>你在旅程裡留下的內容：紀錄、計時、照片、心得、聊天訊息、留言與表情回應。</li>
          <li>推播：你開啟推播時，裝置的推播憑證（用來把通知送到你的手機）。</li>
          <li>你主動送出的意見回饋、評分、截圖與檢舉內容，以及 App 版本和平台（網頁／iOS／Android）。</li>
        </ul>
      </section>
      <section>
        <h2>誰看得到</h2>
        <ul>
          <li>房間裡的內容只有同一個房間的成員看得到；設為「私人」的心得和任務只有你自己看得到。</li>
          <li>公開房間只會在「探索」顯示房間名稱、說明與人數，不會公開成員的紀錄。</li>
          <li>你封鎖的人看不到你的照片、留言和限時動態。</li>
        </ul>
      </section>
      <section>
        <h2>我們怎麼使用</h2>
        <p>只用來提供拍拍的功能（同步、通知、提醒），以及修問題、改善 App。我們不賣資料、不放廣告、不把你的資料拿去訓練模型。</p>
      </section>
      <section>
        <h2>資料存在哪裡</h2>
        <p>資料存放在我們使用的雲端服務（Supabase）上，照片放在私人空間，只能用短時間有效的網址讀取。</p>
      </section>
      <section>
        <h2>刪除你的資料</h2>
        <p>隨時可以在「設定 › 刪除帳號」刪除帳號。你的個人資料、紀錄、照片、心得和留言會一起永久刪除；你開的房間如果還有其他成員，會交給最早加入的成員繼續。</p>
      </section>
      <section>
        <h2>聯絡我們</h2>
        <p>有任何問題，可以在「設定 › 意見回饋」告訴我們。正式的聯絡信箱會在上架前公布。</p>
      </section>
    </LegalPage>
  );
}
