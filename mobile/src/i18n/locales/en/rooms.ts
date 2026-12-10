import { p } from "../../types";
import type { Messages } from "..";

export const rooms: Messages["rooms"] = {
  newJourney: "New journey",
  hideFinishedJourneys: "Hide finished journeys",
  finishedJourneys: p("{count} finished journeys", { one: "{count} finished journey" }),
  findNewBuddies: "Find new buddies",
  browsePublicRooms: "Browse public rooms",
  paipaiIsWarmingUp: "Paipai is warming up…",
  connectionsShakyShowingYourJourneys: "Connection's shaky. Showing your journeys from last time",
  startANewJourney: "Start a new journey",
  getAFewFriendsAnd: "Get a few friends and set off together",
  the6CharacterCodeFrom: "The 6-character code from a friend",
  noJourneysYet: "No journeys yet",
  getAFewFriendsAnd2: "Get a few friends and set off together",
  create: "Create",
  iHaveAnInviteCode: "I have an invite code",
  dayStreak: ", {streak}-day streak",
  onTheMove: ", {count} on the move",
  new: "New",
  arrived: "Arrived",
  memberCount: "{memberCount}",
  buddiesTiming: p("{count} buddies are timing", { one: "{count} buddy is timing" }),
  newRoom: "New room",
  join: "Join",
};
