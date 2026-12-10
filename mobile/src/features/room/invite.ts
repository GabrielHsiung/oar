import { Share } from "react-native";
import type { Room } from "@paipai/core/types";
import { WEB_URL } from "@/lib/web";
import { tr } from "@/i18n";

/** 邀請連結：網頁版會帶入邀請碼；裝了 App 的手機由深連結直接打開加入頁 */
export const inviteLink = (code: string) => `${WEB_URL}/join?code=${encodeURIComponent(code)}`;

export function inviteMessage(room: Pick<Room, "name" | "mission" | "inviteCode">): string {
  return [
    tr("room.iStartedAJourneyCalled", { name: room.name }),
    room.mission ? tr("room.whatWeWantToDo", { mission: room.mission }) : null,
    tr("room.joinHereInviteCode", { inviteLink: inviteLink(room.inviteCode), inviteCode: room.inviteCode }),
  ]
    .filter(Boolean)
    .join("\n");
}

/** 系統分享面板（原生）；使用者取消不算錯 */
export async function shareInvite(room: Pick<Room, "name" | "mission" | "inviteCode">): Promise<boolean> {
  try {
    const r = await Share.share({ message: inviteMessage(room), title: tr("room.join", { name: room.name }) });
    return r.action === Share.sharedAction;
  } catch {
    return false;
  }
}

/** 邀請碼：大寫英數 6 碼 */
export const CODE_LENGTH = 6;
export const normalizeCode = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LENGTH);
