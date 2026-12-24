# 介紹頁照片（第一次打開 App 的 4 頁介紹）

第 1 頁是會慢慢往上／往下捲的照片格子牆，第 2、4 頁的小拍立得也用這裡的照片。

| 檔名 | 現在的內容 | 在格子牆上的標籤 |
|---|---|---|
| photo-1.jpg | 早上的咖啡＋筆記本 | 出發 07:02（小安） |
| photo-2.jpg | 清晨的跑道 | 出發 06:30（阿哲） |
| photo-3.jpg | 山頂插旗、雲海 | 抵達・爬到山頂了 |
| photo-4.jpg | 夜裡寫程式 | 出發 23:10（小華） |
| photo-5.jpg | 陽光下打開的書 | 抵達・58 分 |
| photo-6.jpg | 海邊夕陽 | 抵達・收工 |
| photo-7.jpg | 林間步道 | 出發 08:15（小明） |
| photo-8.jpg | 窗邊盆栽＋筆記本 | 抵達・1 小時 12 分 |

## 換成真的照片
1. 準備正方形照片（720×720 左右、JPEG、每張 150 KB 以內），**不要有可以認出來的人臉**（或取得當事人同意）。
2. 用**同樣的檔名**覆蓋這個資料夾裡的檔案，不用改程式。
3. 標籤文字在 `mobile/src/i18n/locales/zh-Hant/onboarding.ts`（英文在 `en/onboarding.ts`）的 `wall*` 字串，照片內容換了可以一起改。
4. 重新打包 App（`npx expo export` 或 CI）就會用新照片。

現在的圖是 `mobile/scripts/gen-onboarding-photos.py` 用程式畫的（景深、光暈、顆粒，沒有人臉）：
`python3 -I mobile/scripts/gen-onboarding-photos.py /tmp/out` 會重畫到 /tmp/out（900×900，需要 numpy、opencv-python），
再依序（coffee、track、summit、laptop、book、sunset、forest、plant）縮到 720 存成 photo-1 … photo-8.jpg。
