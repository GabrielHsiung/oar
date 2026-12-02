/**
 * 插畫元件（art agent 負責畫）。API 固定，其他頁面直接用：
 * - <CoverArt cover="book" className="h-32 w-full" />：房間封面場景插畫（依 CoverKey）
 * - <EmptyArt kind="chat" className="h-40" />：空白狀態插畫
 * - <RoomBanner room={room} className="h-36" />：有封面照片用照片，沒有用 CoverArt
 */
export { CoverArt } from "./CoverArt";
export { EmptyArt, type EmptyKind } from "./EmptyArt";
export { RoomBanner } from "./RoomBanner";
