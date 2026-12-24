import { getMyRooms, getProfile, getRoomMembers, getRoomSessions, roomStreak, snapFeed, teamToday } from "@paipai/core/selectors";
import type { MemberDayStatus, PrototypeState, Profile, Room } from "@paipai/core/types";
import { journeyPhase, type JourneyPhase } from "@/features/room/journeyPhase";

/** 旅程牆一張卡需要的全部資料（一次算好，卡片本身不碰 state） */
export interface RoomCard {
  room: Room;
  latestPhoto: string | null;
  /** 別人 24 小時內有新照片 */
  fresh: boolean;
  /** 正在計時的人（不含自己） */
  runners: Profile[];
  streak: number;
  memberCount: number;
  team: MemberDayStatus[];
  /** 旅程走到哪：已結束／已到期／剩 N 天…（拍立得角落的小徽章） */
  phase: JourneyPhase;
}

const FRESH_MS = 24 * 60 * 60 * 1000;

/** 用 core 的 selectors 算出旅程牆（進行中在前；結束的另外一組） */
export function buildRoomCards(s: PrototypeState, now = Date.now()): { active: RoomCard[]; ended: RoomCard[] } {
  const cards = getMyRooms(s).map((room): RoomCard => {
    const feed = snapFeed(s, room.id);
    const latest = feed[0] ?? null;
    const latestOther = feed.find((p) => p.userId !== s.currentUserId);
    const runners = getRoomSessions(s, room.id)
      .filter((x) => x.userId !== s.currentUserId)
      .map((x) => getProfile(s, x.userId))
      .filter((p): p is Profile => !!p);
    return {
      room,
      latestPhoto: latest?.photo ?? null,
      fresh: !!latestOther && now - new Date(latestOther.createdAt).getTime() < FRESH_MS,
      runners,
      streak: room.status === "active" ? roomStreak(s, room.id) : 0,
      memberCount: getRoomMembers(s, room.id).length,
      team: room.status === "active" ? teamToday(s, room.id).map((t) => t.status) : [],
      phase: journeyPhase(s, room),
    };
  });
  return { active: cards.filter((c) => c.room.status === "active"), ended: cards.filter((c) => c.room.status !== "active") };
}
