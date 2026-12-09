/**
 * 每日一句：在對的情境，輕輕地說一句鼓勵的話。
 *
 * 設計：
 * - 畫面上只出現「白話的一句」（每個人都看得懂、不說教）；點一下才看到背後的經文（出處）。
 * - 依情境挑（出發、專注中、抵達、休息／沒做到、一起、每天），
 *   同一天、同一個情境、同一個人固定同一句 → 每天換一句，但不會一直跳。
 * - 經文用《和合本》（1919，公版）；白話句是拍拍自己寫的，意思貼著那節經文。
 * - 設定可以關掉（encourageEnabled），也可以只看白話不看出處（showVerse）。
 */

export type EncourageContext = "start" | "focus" | "finish" | "rest" | "together" | "daily";

export type Encouragement = {
  id: string;
  ctx: EncourageContext[];
  /** 畫面上顯示的白話句（短、溫暖） */
  text: string;
  /** 經文出處，例如「腓立比書 4:13」 */
  ref: string;
  /** 和合本經文（節錄） */
  verse: string;
};

export const ENCOURAGEMENTS: Encouragement[] = [
  // ── 出發
  { id: "zec4-10", ctx: ["start"], text: "開始了，就已經是一步。", ref: "撒迦利亞書 4:10", verse: "誰藐視這日的事為小呢？" },
  { id: "mt6-34", ctx: ["start", "daily"], text: "不用一次做完，把今天過好就好。", ref: "馬太福音 6:34", verse: "不要為明天憂慮，因為明天自有明天的憂慮；一天的難處一天當就夠了。" },
  { id: "ecc9-10", ctx: ["start", "focus"], text: "手上這件事，好好做就很棒。", ref: "傳道書 9:10", verse: "凡你手所當做的事要盡力去做。" },
  { id: "pr16-3", ctx: ["start"], text: "把擔心放下，然後開始。", ref: "箴言 16:3", verse: "你所做的，要交託耶和華，你所謀的，就必成立。" },
  { id: "jos1-9", ctx: ["start", "daily"], text: "別怕，往前走就對了。", ref: "約書亞記 1:9", verse: "你當剛強壯膽！不要懼怕，也不要驚惶。" },
  { id: "job8-7", ctx: ["start", "daily"], text: "從小小的開始，會走得很遠。", ref: "約伯記 8:7", verse: "你起初雖然微小，終久必甚發達。" },

  // ── 專注中
  { id: "isa30-15", ctx: ["focus"], text: "安靜下來，力量就在裡面。", ref: "以賽亞書 30:15", verse: "你們得力在乎平靜安穩。" },
  { id: "col3-23", ctx: ["focus"], text: "用心做，不是做給誰看。", ref: "歌羅西書 3:23", verse: "無論做甚麼，都要從心裡做，像是給主做的，不是給人做的。" },
  { id: "isa40-31", ctx: ["focus", "rest"], text: "累了也沒關係，會再有力氣的。", ref: "以賽亞書 40:31", verse: "但那等候耶和華的必從新得力。他們必如鷹展翅上騰；他們奔跑卻不困倦，行走卻不疲乏。" },
  { id: "gal6-9", ctx: ["focus", "finish"], text: "種子正在長，只是還看不見。", ref: "加拉太書 6:9", verse: "我們行善，不可喪志；若不灰心，到了時候就要收成。" },
  { id: "pr13-11", ctx: ["focus"], text: "一點一點，也是在往前。", ref: "箴言 13:11", verse: "勤勞積蓄的，必見加增。" },
  { id: "2co12-9", ctx: ["focus", "rest"], text: "覺得不夠的時候，恩典是夠的。", ref: "哥林多後書 12:9", verse: "我的恩典夠你用的，因為我的能力是在人的軟弱上顯得完全。" },
  { id: "php4-13", ctx: ["focus", "start"], text: "你比你以為的更有力量。", ref: "腓立比書 4:13", verse: "我靠着那加給我力量的，凡事都能做。" },

  // ── 抵達
  { id: "2ti4-7", ctx: ["finish"], text: "今天這一段，你跑完了。", ref: "提摩太後書 4:7", verse: "當跑的路我已經跑盡了。" },
  { id: "lk16-10", ctx: ["finish"], text: "小事做好，也值得被看見。", ref: "路加福音 16:10", verse: "人在最小的事上忠心，在大事上也忠心。" },
  { id: "mk6-31", ctx: ["finish", "rest"], text: "做完了，好好歇一下吧。", ref: "馬可福音 6:31", verse: "你們來同我暗暗地到曠野地方去歇一歇。" },
  { id: "1sa7-12", ctx: ["finish"], text: "回頭看，路是這樣一步步走出來的。", ref: "撒母耳記上 7:12", verse: "到如今耶和華都幫助我們。" },
  { id: "ecc3-11", ctx: ["finish", "daily"], text: "每件事，都會在對的時候變美。", ref: "傳道書 3:11", verse: "神造萬物，各按其時成為美好。" },
  { id: "1co15-58", ctx: ["finish"], text: "你付出的，都不會白費。", ref: "哥林多前書 15:58", verse: "你們的勞苦在主裡面不是徒然的。" },

  // ── 休息／沒做到
  { id: "isa40-29", ctx: ["rest"], text: "停下來不是放棄，是在重新得力。", ref: "以賽亞書 40:29", verse: "疲乏的，他賜能力；軟弱的，他加力量。" },
  { id: "lam3-22", ctx: ["rest", "daily"], text: "今天沒做到也沒關係，明天又是新的。", ref: "耶利米哀歌 3:22-23", verse: "他的憐憫不致斷絕。每早晨，這都是新的。" },
  { id: "gal6-4", ctx: ["rest", "together"], text: "不用跟別人比，走你自己的路。", ref: "加拉太書 6:4", verse: "各人應當察驗自己的行為；這樣，他所誇的就專在自己，不在別人了。" },
  { id: "ps127-2", ctx: ["rest"], text: "休息，也是好好生活的一部分。", ref: "詩篇 127:2", verse: "惟有耶和華所親愛的，必叫他安然睡覺。" },
  { id: "mt11-28", ctx: ["rest"], text: "重擔放下來一點，會走得更遠。", ref: "馬太福音 11:28", verse: "凡勞苦擔重擔的人可以到我這裡來，我就使你們得安息。" },
  { id: "pr24-16", ctx: ["rest"], text: "跌倒了，再站起來就好。", ref: "箴言 24:16", verse: "義人雖七次跌倒，仍必興起。" },
  { id: "ps55-22", ctx: ["rest"], text: "不完美的一天，也會被好好接住。", ref: "詩篇 55:22", verse: "你要把你的重擔卸給耶和華，他必撫養你。" },

  // ── 一起
  { id: "ecc4-9", ctx: ["together"], text: "一起走，就不孤單。", ref: "傳道書 4:9-10", verse: "兩個人總比一個人好……若是跌倒，這人可以扶起他的同伴。" },
  { id: "heb10-24", ctx: ["together"], text: "互相打氣，是最好的禮物。", ref: "希伯來書 10:24", verse: "又要彼此相顧，激發愛心，勉勵行善。" },
  { id: "rom12-15", ctx: ["together"], text: "為朋友的進步開心吧。", ref: "羅馬書 12:15", verse: "與喜樂的人要同樂；與哀哭的人要同哭。" },
  { id: "pr27-17", ctx: ["together"], text: "好朋友會讓彼此變得更好。", ref: "箴言 27:17", verse: "鐵磨鐵，磨出刃來；朋友相感也是如此。" },
  { id: "pr16-24", ctx: ["together", "daily"], text: "一句好話，可以點亮別人一整天。", ref: "箴言 16:24", verse: "良言如同蜂房，使心覺甘甜，使骨得醫治。" },

  // ── 每天
  { id: "ps118-24", ctx: ["daily"], text: "今天，是送給你的一天。", ref: "詩篇 118:24", verse: "這是耶和華所定的日子，我們在其中要高興歡喜。" },
  { id: "1th5-18", ctx: ["daily", "finish"], text: "心存感謝，日子會變亮。", ref: "帖撒羅尼迦前書 5:18", verse: "凡事謝恩。" },
  { id: "isa43-4", ctx: ["daily", "rest"], text: "你比你想的更被珍惜。", ref: "以賽亞書 43:4", verse: "因我看你為寶為尊；又因我愛你。" },
  { id: "pr17-22", ctx: ["daily"], text: "開心一點，是最好的藥。", ref: "箴言 17:22", verse: "喜樂的心乃是良藥。" },
  { id: "rom12-12", ctx: ["daily", "focus"], text: "抱著盼望，慢慢走過今天。", ref: "羅馬書 12:12", verse: "在指望中要喜樂，在患難中要忍耐，禱告要恆切。" },
  { id: "php4-6", ctx: ["daily", "rest"], text: "把煩惱說出來，心會平安下來。", ref: "腓立比書 4:6", verse: "應當一無掛慮，只要凡事藉着禱告、祈求，和感謝，將你們所要的告訴神。" },
];

/** 字串雜湊（FNV-1a），讓同一天同一個人挑到同一句 */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * 挑一句：同一天（dateKey，YYYY-MM-DD）、同一個情境、同一個人固定同一句。
 * salt 可以讓同一天的不同場合（例如兩次計時）換一句：傳 session id 之類的。
 */
export function pickEncouragement(ctx: EncourageContext, dateKey: string, userId = "", salt = ""): Encouragement {
  const pool = ENCOURAGEMENTS.filter((e) => e.ctx.includes(ctx));
  const list = pool.length ? pool : ENCOURAGEMENTS;
  return list[hash(`${ctx}|${dateKey}|${userId}|${salt}`) % list.length];
}

/** 設定：每日一句（預設開）、點開看出處（預設開） */
export type EncouragePrefs = { enabled: boolean; showVerse: boolean };
export const DEFAULT_ENCOURAGE_PREFS: EncouragePrefs = { enabled: true, showVerse: true };
