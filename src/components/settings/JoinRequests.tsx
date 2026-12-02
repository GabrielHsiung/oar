"use client";

import { Check, Inbox, X } from "lucide-react";
import { useEffect, useState } from "react";
import { ProfileAvatar } from "@/components/ui/Avatar";
import { Card, Pill, SectionTitle } from "@/components/ui/App";
import { useToast } from "@/components/ui/Toast";
import { celebrate } from "@/lib/celebrate";
import { formatRelative } from "@/lib/dates";
import { useNow } from "@/lib/hooks/useNow";
import { getRoom, pendingJoinRequests } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";

/**
 * 房主審核加入申請（id="requests"，推播連結 /r/{room}/settings#requests 會捲到這裡）。
 * 只給房主看；呼叫端負責判斷。
 */
export function JoinRequests({ roomId }: { roomId: string }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const now = useNow(60_000);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const list = pendingJoinRequests(state, roomId);
  const room = getRoom(state, roomId);
  const isPublic = room?.visibility === "public";

  // 網址帶 #requests：資料就緒後捲過來
  useEffect(() => {
    if (window.location.hash !== "#requests") return;
    const t = window.setTimeout(() => document.getElementById("requests")?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
    return () => window.clearTimeout(t);
  }, []);

  const decide = (id: string, name: string, approve: boolean) => {
    const r = actions.decideJoinRequest(id, approve);
    if (!r.ok) {
      setErrors((e) => ({ ...e, [id]: r.error }));
      toast(r.error, "error");
      return;
    }
    setErrors((e) => {
      const next = { ...e };
      delete next[id];
      return next;
    });
    if (approve) {
      toast(`已核可，${name} 加入了房間`, "success");
      celebrate("small", `歡迎 ${name} 上船！`);
    } else {
      toast(`已婉拒 ${name} 的申請`);
    }
  };

  return (
    <section id="requests" className="scroll-mt-4">
      <SectionTitle action={list.length > 0 ? <Pill tone="sun" className="tabular">{list.length}</Pill> : undefined}>加入申請</SectionTitle>
      {list.length === 0 ? (
        <Card className="flex items-center gap-3 py-3.5">
          <Inbox size={22} className="shrink-0 text-ink-300" aria-hidden />
          <p className="text-[13px] leading-snug text-ink-500">
            {isPublic ? "目前沒有待審核的申請。有人從探索申請加入時，會出現在這裡。" : "目前沒有待審核的申請。打開「公開到探索」，大家就能找到這個房間。"}
          </p>
        </Card>
      ) : (
        <ul className="space-y-3">
          {list.map((j) => {
            const name = j.profile?.displayName ?? "申請人";
            return (
              <li key={j.id}>
                <Card animate={false} className="p-4">
                  <div className="flex items-start gap-3">
                    <ProfileAvatar profile={j.profile ?? { displayName: name, avatarTone: "sand", avatarPhoto: null }} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[15px] font-semibold text-ink-900">{name}</span>
                        <span className="shrink-0 text-[12px] text-ink-500">{formatRelative(j.createdAt, now)}</span>
                      </p>
                      {j.message ? (
                        <p className="mt-1 text-[14px] leading-relaxed whitespace-pre-line text-ink-700">「{j.message}」</p>
                      ) : (
                        <p className="mt-1 text-[13px] text-ink-500">沒有留言</p>
                      )}
                    </div>
                  </div>
                  {errors[j.id] && (
                    <p className="mt-2 text-[13px] text-coral-700" role="alert">
                      {errors[j.id]}
                    </p>
                  )}
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => decide(j.id, name, false)}
                      className="press flex h-12 items-center justify-center gap-1.5 rounded-2xl bg-sand-100 text-[15px] font-semibold text-ink-700"
                    >
                      <X size={18} aria-hidden />
                      婉拒
                    </button>
                    <button
                      type="button"
                      onClick={() => decide(j.id, name, true)}
                      className="press flex h-12 items-center justify-center gap-1.5 rounded-2xl bg-leaf-500 text-[15px] font-semibold text-white"
                    >
                      <Check size={18} aria-hidden />
                      核可
                    </button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
