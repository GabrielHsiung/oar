# Design v2：App 感、圖示化（2026-12-01 使用者回饋）

> 使用者說：「希望更圖示一點，不要那麼網站文字的感覺，去想現代 App 操作介面的感覺。」
> 這一版取代 CONTRACT 裡「少卡片」的規則；其他產品紅線（不做遊戲化、不排行、不強迫）不變。

## 原則
1. **圖示先行，文字最少**：每個項目、按鈕、統計都有圖示（`IconTile` 圓角方塊）；說明文字能省就省，改成圖示＋短標籤。一行說明最多 1 行。
2. **卡片化**：內容放在白色大圓角卡片（`Card`）裡，背景是淺灰綠 `#f4f5f2`。卡片之間 12px 間距。
3. **進度用圓環**：個人今日進度、成員進度、房間共同進度都用 `ProgressRing`（中間放數字或 ✓）。進度條只用在很窄的地方。
4. **大顆可點**：主要操作 ≥ 48px 高；快速操作用 2–3 欄 `ActionTile` 格線；圓形 `CircleButton` 放右上角。按下有 `active:scale` 回饋。
5. **頂部 `AppBar`**：大標題（26px 粗體）＋小副標＋右側圓形按鈕。不要再用文字連結當主要操作。
6. **頭像列**：成員用一排可橫向捲動的大頭像（`ProgressRing` 包著 `Avatar`），下方名字、狀態用小圖示徽章（▶ 進行中、✓ 完成、☾ 休息）。
7. **列表**：用 `ListRow`（左圖示、右側數值或 chevron），放在 `Card` 裡，列與列之間用細分隔線。
8. **數字醒目**：統計用 `StatTile` 兩欄格線，大數字粗體。
9. 顏色仍只用 token：sea 主色、leaf 完成、sun 進行中/提醒、coral 愛心、sand 中性。
10. 動畫：只有按壓縮放、進度圓環過渡、船的輕微晃動。

## 共用元件（src/components/ui/App.tsx）
`Card`、`IconTile`、`ProgressRing`、`ActionTile`、`StatTile`、`ListRow`、`AppBar`、`CircleButton`、`SectionTitle`、`Pill`。陰影 token：`--shadow-card`、`--shadow-float`。

## 圖示對照（lucide-react）
| 概念 | 圖示 |
|---|---|
| 房間首頁 | `Sailboat` |
| 任務 | `ListChecks` |
| 日誌 | `BookHeart` / `NotebookPen` |
| 進度 | `ChartNoAxesColumn` |
| 初衷 | `Compass` / `Quote` |
| 時間型 | `Timer` |
| 數量型 | `Hash` |
| Checklist | `ListTodo` |
| 自由紀錄 | `PenLine` |
| 開始／暫停／結束 | `Play` / `Pause` / `Square` |
| 手動補登 | `ClockPlus` |
| 休息 | `Moon` |
| 邀請 | `UserPlus` |
| 鼓勵 | `HandHeart`、`Sparkles`、`Flame`、`Heart` |
| 里程碑 | `Flag` |
| 成果 | `Trophy` |
| 連續天數 | `Flame` |
| 累積 | `Hourglass` |
| 私人／共享 | `Lock` / `Users` |
