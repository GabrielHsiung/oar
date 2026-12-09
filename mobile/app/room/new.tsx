import { CreateRoomWizard } from "@/features/room/create/CreateRoomWizard";

/** 建房精靈（RN-UX §6.6；presentation modal 設定在 app/_layout.tsx） */
export default function NewRoomRoute() {
  return <CreateRoomWizard />;
}
