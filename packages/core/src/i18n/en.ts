import type { CoreMessages } from "./index";

/** core 的使用者文字（English） */
export const en: CoreMessages = {
  number: { intl: "en-US" },
  dates: {
    weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    /** "Tue, Dec 1" */
    long: "{w}, {mon} {d}",
    short: "{m}/{d}",
    am: "AM",
    pm: "PM",
    /** "3:05 PM" */
    clock: "{h}:{mm} {period}",
    justNow: "just now",
    minutesAgo: { one: "{n} min ago", other: "{n} min ago" },
    hoursAgo: { one: "{n} hr ago", other: "{n} hr ago" },
    yesterday: "yesterday",
    daysAgo: { one: "{n} day ago", other: "{n} days ago" },
  },
  format: {
    minutes: { one: "{n} min", other: "{n} min" },
    hours: { one: "{h} hr", other: "{h} hr" },
    hoursMinutes: "{h} hr {m} min",
    amount: "{value} {unit}",
  },
  schedule: {
    timesPerWeek: { one: "Once a week", other: "{n} days a week" },
    everyDay: "Every day",
    weekdays: "Weekdays",
    weekend: "Weekends",
    dayNames: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    days: "{days}",
    joiner: ", ",
  },
  units: {
    分鐘: { one: "min", other: "min" },
    分: { one: "min", other: "min" },
    小時: { one: "hr", other: "hr" },
    次: { one: "time", other: "times" },
    項: { one: "item", other: "items" },
    個: { other: "" },
    個里程碑: { one: "milestone", other: "milestones" },
    天補登: { one: "day logged later", other: "days logged later" },
    天: { one: "day", other: "days" },
  },
  plans: {
    free: "Free",
    plus: "Paipai Plus",
    roomLimit: "On Free you can be in up to {max} active journeys at once. Finish or leave one first — or upgrade to Paipai Plus.",
    perks: [
      { emoji: "⛵", title: "More journeys at once", detail: "5 on Free, up to 50 with Plus" },
      { emoji: "👥", title: "Bigger rooms", detail: "Room size goes from 8 to 50 people" },
      { emoji: "🌌", title: "Special room themes", detail: "Aurora, cherry blossoms, starry night… a whole new look for your room" },
      { emoji: "🖼️", title: "My photo frame", detail: "Polaroid, film, gold leaf… friends see it on every photo you share" },
      { emoji: "✨", title: "Special reactions & avatar rings", detail: "Exclusive reactions and avatar rings (coming soon)" },
      { emoji: "🍅", title: "Pomodoro & recap quizzes", detail: "Focus rounds with auto breaks, and quizzes for your room" },
      { emoji: "🗓️", title: "Flexible plans", detail: "Different tasks on different days, custom units and milestone checklists" },
      { emoji: "🌍", title: "Public rooms & photo covers", detail: "Open your room to people who want to join, and use your own photo as the cover" },
    ],
  },
  frames: {
    polaroid: { name: "Polaroid", line: "Creamy photo paper with a strip to write on" },
    film: { name: "Film", line: "Black film border and sprocket holes, fresh from the darkroom" },
    gold: { name: "Gold leaf", line: "A thin gold edge with little flourishes in each corner" },
    sparkle: { name: "Sparkle", line: "A soft glow, with stars twinkling in the corners" },
    sticker: { name: "Sticker", line: "A white sticker edge, taped down at two corners" },
    stamp: { name: "Vintage stamp", line: "Perforated stamp edges and a tiny postmark" },
  },
  nudge: {
    default: "Knock knock~ let's keep going today!",
    presets: ["Knock knock~ let's keep going today!", "Waiting to set off with you ⛵", "How's today going?", "I'm starting — come join me!"],
  },
};
