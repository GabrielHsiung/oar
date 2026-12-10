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

import { coreLocale, type CoreLocale } from "./i18n";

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

/**
 * 英文版（App 用）：白話句是另外寫的（不是直譯），經文是 World English Bible（WEB，公版），出處同一節。
 * 新語言照這個格式加一份（ENCOURAGEMENT_TEXT），沒有的語言用英文。
 */
export type EncouragementText = { text: string; ref: string; verse: string };

export const ENCOURAGEMENT_TEXT: Partial<Record<CoreLocale, Record<string, EncouragementText>>> = {
  en: {
    "zec4-10": { text: "Starting is already a step.", ref: "Zechariah 4:10", verse: "Indeed, who despises the day of small things?" },
    "mt6-34": { text: "No need to do it all at once. Just make today a good one.", ref: "Matthew 6:34", verse: "Therefore don't be anxious for tomorrow, for tomorrow will be anxious for itself. Each day's own evil is sufficient." },
    "ecc9-10": { text: "Give this one thing your all. That's plenty.", ref: "Ecclesiastes 9:10", verse: "Whatever your hand finds to do, do it with your might;" },
    "pr16-3": { text: "Set the worry down, then begin.", ref: "Proverbs 16:3", verse: "Commit your deeds to Yahweh, and your plans shall succeed." },
    "jos1-9": { text: "Don't be afraid. Just keep walking.", ref: "Joshua 1:9", verse: "Be strong and courageous. Don't be afraid, neither be dismayed:" },
    "job8-7": { text: "Small beginnings can go a long way.", ref: "Job 8:7", verse: "Though your beginning was small, yet your latter end would greatly increase." },

    "isa30-15": { text: "Get quiet. The strength is in there.", ref: "Isaiah 30:15", verse: "Your strength will be in quietness and in confidence." },
    "col3-23": { text: "Do it with heart, not for an audience.", ref: "Colossians 3:23", verse: "And whatever you do, work heartily, as for the Lord, and not for men," },
    "isa40-31": { text: "Tired is okay. Your strength will come back.", ref: "Isaiah 40:31", verse: "But those who wait for Yahweh will renew their strength. They will mount up with wings like eagles. They will run, and not be weary. They will walk, and not faint." },
    "gal6-9": { text: "The seeds are growing, even if you can't see them yet.", ref: "Galatians 6:9", verse: "Let us not be weary in doing good, for we will reap in due season, if we don't give up." },
    "pr13-11": { text: "Little by little is still forward.", ref: "Proverbs 13:11", verse: "he who gathers by hand makes it grow." },
    "2co12-9": { text: "When you feel like not enough, grace is enough.", ref: "2 Corinthians 12:9", verse: "My grace is sufficient for you, for my power is made perfect in weakness." },
    "php4-13": { text: "You're stronger than you think.", ref: "Philippians 4:13", verse: "I can do all things through Christ, who strengthens me." },

    "2ti4-7": { text: "You ran today's stretch. All of it.", ref: "2 Timothy 4:7", verse: "I have fought the good fight. I have finished the course. I have kept the faith." },
    "lk16-10": { text: "Small things done well deserve to be seen too.", ref: "Luke 16:10", verse: "He who is faithful in a very little is faithful also in much." },
    "mk6-31": { text: "All done. Go have a proper rest.", ref: "Mark 6:31", verse: "You come apart into a deserted place, and rest awhile." },
    "1sa7-12": { text: "Look back: this is how the path got made, one step at a time.", ref: "1 Samuel 7:12", verse: "Yahweh helped us until now." },
    "ecc3-11": { text: "Everything turns beautiful at the right time.", ref: "Ecclesiastes 3:11", verse: "He has made everything beautiful in its time." },
    "1co15-58": { text: "Nothing you put in is wasted.", ref: "1 Corinthians 15:58", verse: "your labor is not in vain in the Lord." },

    "isa40-29": { text: "Pausing isn't quitting. It's getting your strength back.", ref: "Isaiah 40:29", verse: "He gives power to the weak. He increases the strength of him who has no might." },
    "lam3-22": { text: "Missed today? That's okay. Tomorrow is brand new.", ref: "Lamentations 3:22-23", verse: "his compassion doesn't fail. They are new every morning;" },
    "gal6-4": { text: "No need to compare. Walk your own path.", ref: "Galatians 6:4", verse: "But let each man test his own work, and then he will take pride in himself and not in his neighbor." },
    "ps127-2": { text: "Rest is part of living well, too.", ref: "Psalm 127:2", verse: "for he gives sleep to his loved ones." },
    "mt11-28": { text: "Put the heavy stuff down a little. You'll go further.", ref: "Matthew 11:28", verse: "Come to me, all you who labor and are heavily burdened, and I will give you rest." },
    "pr24-16": { text: "Fell down? Just get back up.", ref: "Proverbs 24:16", verse: "for a righteous man falls seven times, and rises up again;" },
    "ps55-22": { text: "Even a messy day gets caught gently.", ref: "Psalm 55:22", verse: "Cast your burden on Yahweh, and he will sustain you." },

    "ecc4-9": { text: "Walk together and you're never alone.", ref: "Ecclesiastes 4:9-10", verse: "Two are better than one… For if they fall, the one will lift up his fellow;" },
    "heb10-24": { text: "Cheering each other on is the best gift.", ref: "Hebrews 10:24", verse: "Let us consider how to provoke one another to love and good works," },
    "rom12-15": { text: "Be happy for your friends' wins.", ref: "Romans 12:15", verse: "Rejoice with those who rejoice. Weep with those who weep." },
    "pr27-17": { text: "Good friends make each other better.", ref: "Proverbs 27:17", verse: "Iron sharpens iron; so a man sharpens his friend's countenance." },
    "pr16-24": { text: "One kind word can light up someone's whole day.", ref: "Proverbs 16:24", verse: "Pleasant words are a honeycomb, sweet to the soul, and health to the bones." },

    "ps118-24": { text: "Today is a gift, made for you.", ref: "Psalm 118:24", verse: "This is the day that Yahweh has made. We will rejoice and be glad in it!" },
    "1th5-18": { text: "A thankful heart makes the day brighter.", ref: "1 Thessalonians 5:18", verse: "In everything give thanks," },
    "isa43-4": { text: "You're more treasured than you know.", ref: "Isaiah 43:4", verse: "Since you have been precious and honored in my sight, and I have loved you;" },
    "pr17-22": { text: "A little joy is the best medicine.", ref: "Proverbs 17:22", verse: "A cheerful heart makes good medicine," },
    "rom12-12": { text: "Hold on to hope, and take today slowly.", ref: "Romans 12:12", verse: "rejoicing in hope; enduring in troubles; continuing steadfastly in prayer;" },
    "php4-6": { text: "Say what's weighing on you. Peace will follow.", ref: "Philippians 4:6", verse: "In nothing be anxious, but in everything, by prayer and petition with thanksgiving, let your requests be made known to God." },
  },
};

/** 某一句在指定語言的文字（繁體中文＝原文；沒有翻譯的語言用英文） */
export function localizeEncouragement(e: Encouragement, locale: CoreLocale = coreLocale()): Encouragement {
  if (locale === "zh-Hant") return e;
  const tr = ENCOURAGEMENT_TEXT[locale]?.[e.id] ?? ENCOURAGEMENT_TEXT.en?.[e.id];
  return tr ? { ...e, ...tr } : e;
}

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
export function pickEncouragement(ctx: EncourageContext, dateKey: string, userId = "", salt = "", locale: CoreLocale = coreLocale()): Encouragement {
  const pool = ENCOURAGEMENTS.filter((e) => e.ctx.includes(ctx));
  const list = pool.length ? pool : ENCOURAGEMENTS;
  return localizeEncouragement(list[hash(`${ctx}|${dateKey}|${userId}|${salt}`) % list.length], locale);
}

/** 設定：每日一句（預設開）、點開看出處（預設開） */
export type EncouragePrefs = { enabled: boolean; showVerse: boolean };
export const DEFAULT_ENCOURAGE_PREFS: EncouragePrefs = { enabled: true, showVerse: true };
