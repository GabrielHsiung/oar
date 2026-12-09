"use client";

import { Mascot } from "@/components/brand/Mascot";
import { GroupFooter, SettingsGroup, SettingsPage } from "@/components/settings/Grouped";
import { ProfileAvatar } from "@/components/ui/Avatar";
import { useToast } from "@/components/ui/Toast";
import { formatRelative } from "@/lib/dates";
import { myBlockedPeople } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";

/** 設定 › 已封鎖的人：看得到封鎖了誰，一鍵解除 */
export default function BlockedPage() {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const people = myBlockedPeople(state);

  const unblock = (userId: string, name: string) => {
    const r = actions.unblockUser(userId);
    if (!r.ok) return toast(r.error, "error");
    toast(`已解除封鎖${name}`, "success");
  };

  return (
    <SettingsPage title="已封鎖的人">
      {people.length === 0 ? (
        <div className="mt-10 flex flex-col items-center px-6 text-center">
          <Mascot mood="happy" size={92} />
          <p className="mt-3 text-[17px] font-bold text-ink-900">沒有封鎖任何人</p>
          <p className="mt-1.5 max-w-[19rem] text-[14px] leading-relaxed text-ink-500">
            如果有人讓你不舒服，可以在他的照片或留言右邊點「⋯」封鎖。對方不會收到通知。
          </p>
        </div>
      ) : (
        <>
          <SettingsGroup>
            {people.map((p) => {
              const name = p.profile?.displayName ?? "已離開的使用者";
              return (
                <div key={p.id} className="flex min-h-[3.75rem] items-center gap-3 px-4 py-2.5">
                  <ProfileAvatar profile={p.profile} size="md" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] text-ink-900">{name}</span>
                    <span className="block text-[13px] text-ink-500">{formatRelative(p.createdAt)}封鎖</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => unblock(p.blockedId, name)}
                    className="press h-9 shrink-0 rounded-full bg-sand-100 px-4 text-[14px] font-semibold text-sea-700"
                  >
                    解除封鎖
                  </button>
                </div>
              );
            })}
          </SettingsGroup>
          <GroupFooter>你們不會看到彼此的照片、留言和限時動態，他也不能敲你。解除後就恢復正常，對方不會收到通知。</GroupFooter>
        </>
      )}
    </SettingsPage>
  );
}
