import { p } from "../../types";
import type { Messages } from "..";

export const stories: Messages["stories"] = {
  youGotThis: "You got this 🔥",
  takingABreak: "Taking a break",
  cheeredOn: "Cheered {name} on 🔥",
  cheerOn: "Cheer {name} on",
  isntAcceptingCheersRightNow: "{name} isn't accepting cheers right now",
  cheerAgain: "Cheer again",
  cheerThemOn: "Cheer them on 🔥",
  findFriendsToSnapWith: "Find friends to snap with",
  findFriendsToSnapWith2: "Find friends to snap with →",
  seeMyStory: "See my story",
  iHaventSnappedToday: "I haven't snapped today",
  isDoing: "{name} is doing {v}",
  hasNewPhotos: p("{name} has {unseen} new photos", { one: "{name} has {unseen} new photo" }),
  sStory: "{name}'s story",
  hasntSnappedTodayKnockKnock: "{name} hasn't snapped today. Knock knock",
  replySent: "Reply sent ✨",
  replyTo: "Reply to {name}…",
  takeBackHeart: "Take back heart",
  sendAHeart: "Send a heart",
  more: "More",
  reactions: p("{total} reactions", { one: "{total} reaction" }),
  noReactionsYet: "No reactions yet",
};
