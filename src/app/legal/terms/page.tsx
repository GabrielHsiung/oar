import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = { title: "服務條款（草稿）・拍拍" };

/** 服務條款（草稿） */
export default function TermsPage() {
  return (
    <LegalPage title="服務條款" updated="2026 年 12 月 10 日">
      <section>
        <h2>拍拍是什麼</h2>
        <p>拍拍是讓朋友一起養成習慣的 App：建立旅程、計時、拍照打卡、互相加油。</p>
      </section>
      <section>
        <h2>使用拍拍時，請你</h2>
        <ul>
          <li>只上傳你有權分享的照片和內容。</li>
          <li>不張貼裸露、暴力、騷擾、仇恨或垃圾訊息，也不冒充別人。</li>
          <li>尊重房間裡的每個人。看到不舒服的內容，可以檢舉或封鎖。</li>
        </ul>
      </section>
      <section>
        <h2>我們會怎麼處理</h2>
        <p>收到檢舉後我們會盡快查看。違反規則的內容可能會被移除，情節嚴重的帳號可能會被停用。</p>
      </section>
      <section>
        <h2>你的內容</h2>
        <p>你上傳的內容還是屬於你。你只是授權我們為了提供服務而儲存、顯示給你房間裡的成員看。</p>
      </section>
      <section>
        <h2>拍拍 Plus</h2>
        <p>Plus 目前還沒開放訂閱。開放時會另外說明價格、續訂與取消方式，不會自動扣款。</p>
      </section>
      <section>
        <h2>服務變動</h2>
        <p>拍拍還在持續開發中，功能可能調整。重大變更會在 App 裡通知你。</p>
      </section>
    </LegalPage>
  );
}
