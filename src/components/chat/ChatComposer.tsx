"use client";

import { ArrowDown, SendHorizontal } from "lucide-react";
import { useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { PhotoPicker } from "@/components/ui/PhotoPicker";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Profile } from "@/lib/types";
import { activeMentionQuery, filterMembers } from "./mentions";
import { MENTION_MENU_ID, MentionMenu, mentionOptionId } from "./MentionMenu";
import { haptics } from "@/lib/haptics";

const LINE_HEIGHT = 22;
const MAX_LINES = 4;
const MAX_LEN = 2000;

export interface ChatComposerHandle {
  /** 在游標位置插入 `@名字 `（長按頭像用） */
  insertMention: (name: string) => void;
}

/**
 * 底部固定輸入列：相機、自動長高的文字框（最多 4 行）、圓形送出鈕。
 * 桌面 Enter 送出、Shift+Enter 換行；手機（觸控）Enter 換行。
 * 打 `@` 會在上方浮出成員選單（上下鍵選、Enter／Tab 插入、Esc 關閉）。
 * showJump：使用者在看舊訊息時有新訊息，浮在輸入列上方的「新訊息 ↓」。
 */
export function ChatComposer({
  ref,
  roomId,
  members,
  showJump,
  onJump,
  onSent,
}: {
  ref?: React.Ref<ChatComposerHandle>;
  roomId: string;
  /** 可以 @ 的人（房間成員，不含自己） */
  members: Profile[];
  showJump: boolean;
  onJump: () => void;
  onSent: () => void;
}) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const [text, setText] = useState("");
  const [caret, setCaret] = useState(0);
  const [photo, setPhoto] = useState<string | null>(null);
  const [highlight, setHighlight] = useState({ key: "", index: 0 });
  const [dismissed, setDismissed] = useState<number | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const nextCaret = useRef<number | null>(null);

  // 自動長高
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, LINE_HEIGHT * MAX_LINES + 20)}px`;
  }, [text]);

  // 插入 @ 之後把游標放到插入文字後面
  useLayoutEffect(() => {
    const el = area.current;
    const pos = nextCaret.current;
    if (!el || pos === null) return;
    nextCaret.current = null;
    el.focus();
    el.setSelectionRange(pos, pos);
  }, [text]);

  /* ───────── @提及 ───────── */
  const mention = activeMentionQuery(text, caret);
  const candidates = mention ? filterMembers(members, mention.query) : [];
  const menuOpen = mention !== null && candidates.length > 0 && dismissed !== mention.start;
  const menuKey = mention ? `${mention.start}:${mention.query}` : "";
  const active = highlight.key === menuKey ? Math.min(highlight.index, Math.max(candidates.length - 1, 0)) : 0;

  const replaceRange = (from: number, to: number, insert: string) => {
    const next = (text.slice(0, from) + insert + text.slice(to)).slice(0, MAX_LEN);
    const pos = Math.min(from + insert.length, next.length);
    nextCaret.current = pos;
    setText(next);
    setCaret(pos);
    setDismissed(null);
  };

  const pick = (p: Profile) => {
    if (!mention) return;
    replaceRange(mention.start, caret, `@${p.displayName} `);
  };

  useImperativeHandle(
    ref,
    () => ({
      insertMention(name: string) {
        const el = area.current;
        const at = el ? el.selectionStart : text.length;
        const end = el ? el.selectionEnd : text.length;
        const lead = at > 0 && !/\s/.test(text[at - 1]) ? " " : "";
        replaceRange(at, end, `${lead}@${name} `);
        haptics.selection();
      },
    }),
    // replaceRange 依賴 text
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [text],
  );

  /* ───────── 送出 ───────── */
  const canSend = text.trim().length > 0 || photo !== null;

  const send = () => {
    if (!canSend) return;
    const r = actions.sendMessage(roomId, text, photo);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    setText("");
    setCaret(0);
    setPhoto(null);
    setDismissed(null);
    onSent();
  };

  const syncCaret = (e: React.SyntheticEvent<HTMLTextAreaElement>) => setCaret(e.currentTarget.selectionStart);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (menuOpen) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const step = e.key === "ArrowDown" ? 1 : -1;
        setHighlight({
          key: menuKey,
          index: (active + step + candidates.length) % candidates.length,
        });
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        pick(candidates[active]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setDismissed(mention.start);
        return;
      }
    }
    if (e.key !== "Enter" || e.shiftKey) return;
    // 觸控裝置：Enter 換行，用送出鈕送出
    if (window.matchMedia("(pointer: coarse)").matches) return;
    e.preventDefault();
    send();
  };

  return (
    <div className="relative">
      {menuOpen ? (
        <MentionMenu people={candidates} active={active} onPick={pick} onHover={(index) => setHighlight({ key: menuKey, index })} />
      ) : (
        showJump && (
          <button
            type="button"
            onClick={onJump}
            className="absolute -top-14 left-1/2 flex h-11 -translate-x-1/2 items-center gap-1.5 rounded-full bg-sea-600 px-4 text-[13px] font-semibold text-white shadow-[var(--shadow-float)] transition-transform active:scale-95"
          >
            新訊息
            <ArrowDown size={16} strokeWidth={2.4} aria-hidden />
          </button>
        )
      )}
      <div className="border-t border-line/60 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-lg items-end gap-2 px-3 py-2">
          <PhotoPicker value={photo} onChange={setPhoto} roomId={roomId} userId={state.currentUserId} size="sm" label="照片" />
          <label className="sr-only" htmlFor="chat-input">
            訊息
          </label>
          <textarea
            id="chat-input"
            ref={area}
            rows={1}
            value={text}
            maxLength={MAX_LEN}
            onChange={(e) => {
              setText(e.target.value);
              setCaret(e.target.selectionStart);
            }}
            onSelect={syncCaret}
            onClick={syncCaret}
            onKeyUp={syncCaret}
            onKeyDown={onKeyDown}
            onBlur={() => mention && setDismissed(mention.start)}
            onFocus={() => setDismissed(null)}
            role="combobox"
            aria-expanded={menuOpen}
            aria-controls={menuOpen ? MENTION_MENU_ID : undefined}
            aria-autocomplete="list"
            aria-activedescendant={menuOpen ? mentionOptionId(candidates[active].id) : undefined}
            placeholder="說點什麼，@ 提到夥伴"
            enterKeyHint="enter"
            className="min-h-12 flex-1 resize-none rounded-3xl bg-sand-100 px-4 py-[13px] text-[16px] text-ink-900 outline-none placeholder:text-ink-300 focus:ring-2 focus:ring-sea-300"
            style={{ lineHeight: `${LINE_HEIGHT}px` }}
          />
          <button
            type="button"
            onClick={send}
            disabled={!canSend}
            aria-label="送出"
            className={cn(
              "flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-[transform,background-color] active:scale-90",
              canSend ? "bg-sea-500 text-white shadow-[var(--shadow-card)]" : "bg-sand-200 text-ink-300",
            )}
          >
            <SendHorizontal size={22} strokeWidth={2.2} />
          </button>
        </div>
      </div>
    </div>
  );
}
