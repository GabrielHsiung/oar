import { p } from "../../types";
import type { Messages } from "..";

export const feed: Messages["feed"] = {
  newPhotos: p("{fresh} new photos", { one: "{fresh} new photo" }),
  everyonesMoments: "Everyone's moments",
  backToCamera: "Back to camera",
  offlineShowingPhotosFromLast: "Offline. Showing photos from last time",
  nobodysSharedYetTakeThe: "Nobody's shared yet. Take the first one!",
  yourFriendsPhotosWillShow: "Your friends' photos will show up here",
  takeAPhoto: "Take a photo",
  youreAllCaughtUpYour: "You're all caught up. Your turn to snap one?",
  paipaiIsWarmingUp: "Paipai is warming up…",
  seeSStory: "See {name}'s story",
  deleteThisPhoto: "Delete this photo",
  doubleTapToSendA: "Double-tap to send a heart",
  backToArrivalPhoto: "Back to arrival photo",
  seeDeparturePhoto: "See departure photo",
  setOffArrived: "Set off → Arrived · {minutes}",
  notSentYet: "Not sent yet",
  all: "All",
  andOthers: p("{join} and {rest} others", { one: "{join} and {rest} other" }),
  seeAllComments: p("View all {count} comments", { one: "View {count} comment" }),
  addAComment: "Add a comment…",
};
