// 個人回顧（M4）：node_modules/.bin/jiti packages/core/tests/recap.test.ts
import assert from "node:assert/strict";
import { createSeed } from "../src/mock/seed";
import { journeyIsOver, journeyReview, personalRecap, recapRange } from "../src/recap";
import { addDays, todayKey } from "../src/dates";

const s = createSeed();
const today = todayKey();

// 期間
const w = recapRange(s, "week", 0, today);
assert.ok(w.start <= w.end && w.end <= today, "週期間在今天以前");
const w1 = recapRange(s, "week", 1, today);
assert.equal(addDays(w1.start, 7) <= today || w1.end < w.start, true, "上一週在這週之前");
const m = recapRange(s, "month", 0, today);
assert.ok(m.start.endsWith("-01"), "月回顧從 1 號開始");

// 一週回顧：示範資料「我」這週有紀錄
const r = personalRecap(s, recapRange(s, "week", 1, today));
assert.equal(r.days.length, 7, "上一週 7 天");
assert.ok(r.checkIns > 0 && r.activeDays > 0, "有打卡");
assert.ok(r.longestRun >= 1 && r.longestRun <= 7, "最長連續在範圍內");
assert.ok(r.photos.length <= 6, "照片最多 6 張");
assert.ok(r.photos.every((p, i, a) => i === 0 || a[i - 1].createdAt <= p.createdAt), "照片依時間排");
assert.ok(r.cheerers.every((c) => c.profile.id !== s.currentUserId), "幫我加油的人不含自己");
assert.deepEqual(personalRecap(s, recapRange(s, "week", 1, today)), r, "同樣的資料算出同樣的結果");

// 沒有紀錄的期間
const empty = personalRecap(s, { period: "week", start: "2001-01-01", end: "2001-01-07" });
assert.equal(empty.checkIns, 0);
assert.equal(empty.quote, null);
assert.equal(empty.topJourney, null);

// 旅程回顧：示範資料的「21 天運動同行」已經結束
const run = s.rooms.find((x) => x.id === "room-run")!;
assert.ok(journeyIsOver(run), "示範資料有已結束的旅程");
const j = journeyReview(s, "room-run")!;
assert.equal(j.totalDays, 21, "21 天");
assert.equal(j.chartUnit, "day");
assert.equal(j.chart.length, 21);
assert.ok(j.minutes > 0 && j.checkIns > 0, "有分鐘與打卡");
assert.ok(j.milestones.length > 0 && j.milestones.length <= 6, "有里程碑");
assert.ok(j.milestones.every((x, i, a) => i === 0 || a[i - 1].date <= x.date), "里程碑依日期排");
assert.equal(j.milestones.filter((x) => x.kind === "minutes").length <= 1, true, "分鐘門檻只留最高的");
assert.ok(j.quotes.length >= 1 && j.quotes.length <= 3, "挑了自己的句子");
assert.ok(j.quotes.every((q) => q.roomId === "room-run"), "句子來自這段旅程");
assert.equal(j.members, 3);
assert.equal(journeyReview(s, "nope"), null);
console.log("recap ok", { week: { checkIns: r.checkIns, minutes: r.minutes, quote: r.quote?.text }, journey: { minutes: j.minutes, milestones: j.milestones.map((x) => `${x.kind}:${x.value}`), quotes: j.quotes.map((q) => q.text) } });
