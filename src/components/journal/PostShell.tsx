"use client";

import { Ellipsis, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CommentButton, CommentRow, CommentSheet } from "@/components/social/CommentThread";
import { LikeButton } from "@/components/social/LikeButton";
import { postTime } from "@/components/social/time";
import { Avatar } from "@/components/ui/Avatar";
import { cn } from "@/lib/cn";
import { commentsOf } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ID, PostKind, Profile } from "@/lib/types";

export interface PostMenuItem {
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
  href?: string;
  danger?: boolean;
}

/** 貼文底下預覽的留言數 */
const PREVIEW = 2;

/**
 * Threads 式貼文外框：左邊頭像＋往下延伸的討論串細線，右邊名字、時間、內容、愛心／留言。
 * 有留言時在下面接最新兩則（線連到留言頭像），更多就「看全部留言」。
 * social=false（私人心得）不顯示愛心與留言。
 */
export function PostShell({
  roomId,
  kind,
  targetId,
  author,
  mine,
  at,
  edited,
  meta,
  menu,
  social = true,
  children,
}: {
  roomId: ID;
  kind: PostKind;
  targetId: ID;
  author?: Profile;
  mine: boolean;
  at: string;
  edited?: boolean;
  /** 名字下方的小標（私人、來自計時備註…） */
  meta?: React.ReactNode;
  menu?: PostMenuItem[];
  social?: boolean;
  children: React.ReactNode;
}) {
  const { state } = usePrototype();
  const [sheet, setSheet] = useState(false);
  const name = author?.displayName ?? "成員";
  const comments = social ? commentsOf(state, kind, targetId) : [];
  const preview = comments.slice(-PREVIEW);
  const more = comments.length - preview.length;
  const thread = preview.length > 0;

  return (
    <article className="py-3.5">
      <div className="flex gap-3">
        <div className="flex w-10 shrink-0 flex-col items-center">
          <Avatar name={name} tone={author?.avatarTone ?? "sand"} photo={author?.avatarPhoto} size="md" />
          {thread && <span className="mt-1.5 -mb-1 w-0.5 flex-1 rounded-full bg-line" aria-hidden />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="min-w-0 truncate text-[15px] font-semibold text-ink-900">{mine ? `${name}（我）` : name}</p>
            <span className="tabular shrink-0 text-[12px] text-ink-500">
              {postTime(at)}
              {edited && "・已編輯"}
            </span>
            {menu && menu.length > 0 && <PostMenu items={menu} />}
          </div>
          {meta && <div className="mt-1 flex flex-wrap gap-1.5">{meta}</div>}
          <div className="mt-1.5">{children}</div>
          {social && (
            <div className="mt-1.5 -mb-1 flex items-center gap-1">
              <LikeButton roomId={roomId} kind={kind} targetId={targetId} />
              <CommentButton kind={kind} targetId={targetId} onClick={() => setSheet(true)} />
            </div>
          )}
        </div>
      </div>

      {thread && (
        <div className="mt-1">
          {more > 0 && (
            <div className="flex gap-3">
              <div className="flex w-10 shrink-0 justify-center">
                <span className="w-0.5 rounded-full bg-line" aria-hidden />
              </div>
              <button type="button" onClick={() => setSheet(true)} className="py-1.5 text-[13px] font-medium text-ink-500 active:text-ink-700">
                看全部 {comments.length} 則留言
              </button>
            </div>
          )}
          {preview.map((c, i) => (
            <button key={c.id} type="button" onClick={() => setSheet(true)} className="block w-full text-left" aria-label="看留言串">
              <CommentRow state={state} comment={c} compact threadBelow={i < preview.length - 1} />
            </button>
          ))}
        </div>
      )}

      {social && <CommentSheet open={sheet} onClose={() => setSheet(false)} roomId={roomId} kind={kind} targetId={targetId} />}
    </article>
  );
}

/** 「⋯」小選單（自己的貼文：編輯／刪除） */
function PostMenu({ items }: { items: PostMenuItem[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative -my-2 ml-auto shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="更多選項"
        aria-expanded={open}
        className="inline-flex h-10 w-10 items-center justify-center rounded-full text-ink-500 active:bg-sand-100"
      >
        <Ellipsis size={20} aria-hidden />
      </button>
      {open && (
        <>
          <button type="button" aria-label="關閉選單" className="fixed inset-0 z-30 cursor-default" onClick={() => setOpen(false)} />
          <div role="menu" className="anim-in absolute top-10 right-0 z-40 min-w-40 overflow-hidden rounded-2xl bg-white py-1 shadow-[var(--shadow-card)] ring-1 ring-line">
            {items.map(({ icon: Icon, label, onClick, href, danger }) => {
              const cls = cn(
                "flex h-12 w-full items-center gap-2.5 px-4 text-left text-[15px] font-medium active:bg-sand-100",
                danger ? "text-coral-700" : "text-ink-900",
              );
              const inner = (
                <>
                  <Icon size={18} aria-hidden />
                  {label}
                </>
              );
              return href ? (
                <Link key={label} role="menuitem" href={href} className={cls} onClick={() => setOpen(false)}>
                  {inner}
                </Link>
              ) : (
                <button
                  key={label}
                  role="menuitem"
                  type="button"
                  className={cls}
                  onClick={() => {
                    setOpen(false);
                    onClick?.();
                  }}
                >
                  {inner}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
