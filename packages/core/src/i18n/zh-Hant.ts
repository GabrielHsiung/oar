/** core 的使用者文字（繁體中文，原文）。改這裡＝改網頁的顯示；en.ts 要跟著補。 */
export const zhHant = {
  number: { intl: "zh-TW" },
  dates: {
    weekdays: ["日", "一", "二", "三", "四", "五", "六"],
    /** 「12 月 1 日（二）」 */
    long: "{m} 月 {d} 日（{w}）",
    /** 「12/1」 */
    short: "{m}/{d}",
    am: "上午",
    pm: "下午",
    /** 「下午 3:05」 */
    clock: "{period} {h}:{mm}",
    justNow: "剛剛",
    minutesAgo: { other: "{n} 分鐘前" } as { one?: string; other: string },
    hoursAgo: { other: "{n} 小時前" } as { one?: string; other: string },
    yesterday: "昨天",
    daysAgo: { other: "{n} 天前" } as { one?: string; other: string },
  },
  format: {
    minutes: { other: "{n} 分鐘" } as { one?: string; other: string },
    hours: { other: "{h} 小時" } as { one?: string; other: string },
    hoursMinutes: "{h} 小時 {m} 分",
    /** 「35 章」 */
    amount: "{value} {unit}",
  },
  schedule: {
    timesPerWeek: { other: "一週 {n} 天" } as { one?: string; other: string },
    everyDay: "每天",
    weekdays: "平日",
    weekend: "週末",
    dayNames: ["日", "一", "二", "三", "四", "五", "六"],
    /** 「週一、三、五」 */
    days: "週{days}",
    joiner: "、",
  },
  /** 系統存進資料庫的單位（中文原文）→ 顯示文字；使用者自己打的單位不在這裡，照原樣顯示 */
  units: {} as Record<string, { one?: string; other: string }>,
  plans: {
    free: "免費版",
    plus: "拍拍 Plus",
    roomLimit: "免費版最多同時參加 {max} 個進行中的旅程。先結束或退出一個，或升級拍拍 Plus。",
    perks: [
      { emoji: "⛵", title: "同時參加更多旅程", detail: "免費版 5 個，Plus 最多 50 個" },
      { emoji: "👥", title: "更大的房間", detail: "房間人數上限從 8 人提高到 50 人" },
      { emoji: "🌌", title: "特別房間主題", detail: "極光、櫻花、星空…整個房間換上專屬畫面" },
      { emoji: "🖼️", title: "我的相框", detail: "拍立得、底片、金箔…朋友看到你的每張照片都會套上" },
      { emoji: "✨", title: "特別表情與頭像框", detail: "限定表情回應、個人頭像框（陸續推出）" },
      { emoji: "🍅", title: "番茄鐘與回顧小測驗", detail: "專注、休息自動輪替；房主出題大家答" },
      { emoji: "🗓️", title: "更彈性的計畫", detail: "每週不同天做不同事、自訂單位、里程碑清單" },
      { emoji: "🌍", title: "公開房與照片封面", detail: "讓想加入的人申請進來；用自己的照片當房間封面" },
    ] as { emoji: string; title: string; detail: string }[],
  },
  frames: {
    polaroid: { name: "拍立得", line: "米白相紙、底下留一條寫字的邊" },
    film: { name: "底片", line: "黑色片框和齒孔，像剛沖洗出來" },
    gold: { name: "金箔", line: "細細的金邊，四個角有小花飾" },
    sparkle: { name: "星光閃閃", line: "柔柔的光暈，角落有星星在眨眼" },
    sticker: { name: "貼紙邊", line: "白色貼紙邊，兩角貼著紙膠帶" },
    stamp: { name: "復古郵票", line: "齒孔郵票邊，蓋一個小郵戳" },
  },
  nudge: {
    default: "敲敲～今天也一起加油！",
    presets: ["敲敲～今天也一起加油！", "等你一起出發 ⛵", "今天的進度還好嗎？", "我先開始囉，你也來！"] as string[],
  },
};
