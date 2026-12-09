"use client";

import { ArrowUp, Ellipsis, MessageCircle, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SafetySheet } from "@/components/safety/SafetySheet";
import { Avatar } from "@/components/ui/Avatar";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { commentsOf, getProfile } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ID, PostComment, PostKind, PrototypeState } from "@/lib/types";
import { postTime } from "./time";
import { useLongPress } from "./useLongPress";

/** 留言數＋點開留言串的按鈕 */
export function CommentButton({ kind, targetId, onClick }: { kind: PostKind; targetId: ID; onClick: () => void }) {
  const { state } = usePrototype();
  const count = commentsOf(state, kind, targetId).length;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={count ? `看 ${count} 則留言` : "留言"}
      className="inline-flex h-10 min-w-10 items-center gap-1 rounded-full px-2 text-ink-700 transition-transform active:scale-90"
    >
      <MessageCircle size={20} strokeWidth={2} aria-hidden />
      {count > 0 && <span className="tabular text-[13px] font-medium">{count}</span>}
    </button>
  );
}

/** 一則留言：頭像、名字、時間、內容；自己的可長按或點「⋯」刪除 */
export function CommentRow({
  state,
  comment,
  compact = false,
  threadBelow = false,
}: {
  state: PrototypeState;
  comment: PostComment;
  /** 貼文底下的預覽（小頭像、不能刪） */
  compact?: boolean;
  /** 頭像下面延伸討論串的線 */
  threadBelow?: boolean;
}) {
  const { actions } = usePrototype();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [safety, setSafety] = useState(false);
  const author = getProfile(state, comment.userId);
  const name = author?.displayName ?? "成員";
  const mine = comment.userId === state.currentUserId;
  const canDelete = mine && !compact;
  const press = useLongPress(() => setConfirming(true));

  const remove = () => {
    const r = actions.deleteComment(comment.id);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    toast("已刪除留言", "success");
  };

  return (
    <div className={cn("flex gap-3", compact ? "pt-1" : "py-2.5")} {...(canDelete ? press : {})}>
      <div className="flex w-10 shrink-0 flex-col items-center">
        <Avatar name={name} tone={author?.avatarTone ?? "sand"} photo={author?.avatarPhoto} size={compact ? "sm" : "md"} />
        {threadBelow && <span className="mt-1 w-0.5 flex-1 rounded-full bg-line" aria-hidden />}
      </div>
      <div className={cn("min-w-0 flex-1", compact && "pb-1.5")}>
        <div className="flex items-baseline gap-2">
          <p className={cn("truncate font-semibold text-ink-900", compact ? "text-[14px]" : "text-[15px]")}>{mine ? `${name}（我）` : name}</p>
          <span className="tabular shrink-0 text-[12px] text-ink-500">{postTime(comment.createdAt)}</span>
          {!mine && !compact && (
            <button
              type="button"
              onClick={() => setSafety(true)}
              aria-label="留言選項"
              className="-my-2 ml-auto inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-300 active:bg-sand-100"
            >
              <Ellipsis size={18} aria-hidden />
            </button>
          )}
          {canDelete && !confirming && (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              aria-label="留言選項"
              className="-my-2 ml-auto inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-500 active:bg-sand-100"
            >
              <Ellipsis size={18} aria-hidden />
            </button>
          )}
        </div>
        <p
          className={cn(
            "leading-relaxed break-words whitespace-pre-wrap text-ink-900",
            compact ? "line-clamp-2 text-[14px]" : "text-[15px]",
          )}
        >
          {comment.content}
        </p>
        {!mine && !compact && (
          <SafetySheet
            open={safety}
            onClose={() => setSafety(false)}
            userId={comment.userId}
            name={name}
            target={{ kind: "comment", id: comment.id, roomId: comment.roomId }}
          />
        )}
        {confirming && (
          <div className="anim-in mt-2 flex items-center gap-2">
            <span className="flex-1 text-[13px] text-ink-500">刪除這則留言？</span>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="h-9 rounded-full bg-sand-100 px-3.5 text-[13px] font-semibold text-ink-700 active:scale-95"
            >
              取消
            </button>
            <button
              type="button"
              onClick={remove}
              className="inline-flex h-9 items-center gap-1 rounded-full bg-coral-100 px-3.5 text-[13px] font-semibold text-coral-700 active:scale-95"
            >
              <Trash2 size={15} aria-hidden />
              刪除
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** 留言輸入列 */
export function CommentComposer({
  roomId,
  kind,
  targetId,
  autoFocus,
}: {
  roomId: ID;
  kind: PostKind;
  targetId: ID;
  autoFocus?: boolean;
}) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const me = getProfile(state, state.currentUserId);

  useEffect(() => {
    if (!autoFocus) return;
    const t = window.setTimeout(() => ref.current?.focus(), 320);
    return () => window.clearTimeout(t);
  }, [autoFocus]);

  const send = () => {
    const r = actions.addComment(roomId, kind, targetId, text);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    setText("");
    ref.current?.focus();
  };

  return (
    <div className="flex items-end gap-2.5">
      <Avatar name={me?.displayName ?? "我"} tone={me?.avatarTone ?? "sand"} photo={me?.avatarPhoto} size="md" />
      <div className="flex min-w-0 flex-1 items-end gap-1 rounded-3xl bg-white py-1 pr-1 pl-4 ring-1 ring-line focus-within:ring-2 focus-within:ring-sea-400">
        <textarea
          ref={ref}
          rows={1}
          value={text}
          maxLength={1000}
          onChange={(e) => {
            setText(e.target.value);
            e.target.style.height = "auto";
            e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (text.trim()) send();
            }
          }}
          placeholder="留個言…"
          aria-label="留言內容"
          className="max-h-[120px] min-h-10 flex-1 resize-none bg-transparent py-2 text-[15px] leading-normal text-ink-900 placeholder:text-ink-300 focus:outline-none"
        />
        <button
          type="button"
          onClick={send}
          disabled={!text.trim()}
          aria-label="送出留言"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sea-500 text-white transition-transform active:scale-90 disabled:bg-sand-200 disabled:text-ink-300"
        >
          <ArrowUp size={20} strokeWidth={2.4} aria-hidden />
        </button>
      </div>
    </div>
  );
}

/** 留言串（底部面板）：上面可放原貼文摘要，下面全部留言＋輸入列 */
export function CommentSheet({
  open,
  onClose,
  roomId,
  kind,
  targetId,
  header,
}: {
  open: boolean;
  onClose: () => void;
  roomId: ID;
  kind: PostKind;
  targetId: ID;
  header?: React.ReactNode;
}) {
  const { state } = usePrototype();
  const comments = commentsOf(state, kind, targetId);
  return (
    <Sheet open={open} onClose={onClose} title={comments.length ? `留言・${comments.length}` : "留言"}>
      {header}
      {comments.length ? (
        <div className="divide-y divide-line">
          {comments.map((c) => (
            <CommentRow key={c.id} state={state} comment={c} />
          ))}
        </div>
      ) : (
        <p className="py-6 text-center text-[13px] text-ink-500">還沒有留言，當第一個回應的人吧</p>
      )}
      <div className="sticky bottom-0 -mx-5 mt-2 bg-mist px-5 pt-2 pb-1">
        <CommentComposer roomId={roomId} kind={kind} targetId={targetId} autoFocus={open} />
      </div>
    </Sheet>
  );
}
