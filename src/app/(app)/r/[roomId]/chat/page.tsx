"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChatComposer, type ChatComposerHandle } from "@/components/chat/ChatComposer";
import { ChatEmpty } from "@/components/chat/ChatEmpty";
import { ChatHeader } from "@/components/chat/ChatHeader";
import { chatDayLabel } from "@/components/chat/format";
import { InteractionBubble } from "@/components/chat/InteractionBubble";
import { buildTimeline, roomInteractions, type InteractionTarget } from "@/components/chat/interactions";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { RecallSheet } from "@/components/chat/RecallSheet";
import { PostSheet, type PostRef } from "@/components/feed/PostSheet";
import { CommentSheet } from "@/components/social/CommentThread";
import { useRoomDock } from "@/components/room/RoomShell";
import { Page } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";
import { getProfile, getRoom, getRoomMembers, myNotifications, roomMessages } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ChatMessage, Profile } from "@/lib/types";

/** 離底部多近算「在最底」 */
const NEAR_BOTTOM_PX = 120;

const scrollRoot = () => document.scrollingElement ?? document.documentElement;

export default function ChatPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const { state, actions } = usePrototype();
  const toast = useToast();
  const dock = useRoomDock();
  const [recall, setRecall] = useState<ChatMessage | null>(null);
  const [showJump, setShowJump] = useState(false);
  const atBottom = useRef(true);
  const list = useRef<HTMLDivElement>(null);
  const composer = useRef<ChatComposerHandle>(null);

  const room = getRoom(state, roomId);
  const messages = roomMessages(state, roomId);
  const interactions = useMemo(() => roomInteractions(state, roomId), [state, roomId]);
  const rows = buildTimeline(messages, interactions);
  const [openPost, setOpenPost] = useState<PostRef | null>(null);
  const closePost = useCallback(() => setOpenPost(null), []);
  // 沒有照片的心得：直接開留言面板（上面放心得摘要）
  const [openText, setOpenText] = useState<InteractionTarget | null>(null);
  const [shownText, setShownText] = useState<InteractionTarget | null>(null);
  if (openText && openText !== shownText) setShownText(openText); // 關閉動畫時內容維持
  const members = getRoomMembers(state, roomId);
  const me = state.currentUserId;
  const people = members.map((m) => m.profile);
  const others = people.filter((p) => p.id !== me);
  const last = messages[messages.length - 1];

  const scrollToBottom = useCallback((smooth: boolean) => {
    const el = scrollRoot();
    window.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? "smooth" : "auto",
    });
    atBottom.current = true;
    setShowJump(false);
  }, []);

  // 追蹤使用者是否在最底
  useEffect(() => {
    const onScroll = () => {
      const el = scrollRoot();
      const near = window.innerHeight + window.scrollY >= el.scrollHeight - NEAR_BOTTOM_PX;
      atBottom.current = near;
      if (near) setShowJump(false);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // 內容或底部固定區高度改變（照片載入、輸入列長高、計時列出現）時，原本在最底就維持在最底
  useEffect(() => {
    const target = list.current;
    if (!target) return;
    const ro = new ResizeObserver(() => {
      if (atBottom.current) window.scrollTo({ top: scrollRoot().scrollHeight });
    });
    ro.observe(target);
    ro.observe(document.body);
    return () => ro.disconnect();
  }, []);

  // 進入頁面：直接到最底
  useLayoutEffect(() => {
    window.scrollTo({ top: scrollRoot().scrollHeight });
    atBottom.current = true;
  }, []);

  // 新訊息：自己送的或本來就在最底 → 捲到底；在看舊訊息 → 顯示「新訊息 ↓」
  const lastSeen = useRef(last?.id);
  useEffect(() => {
    if (!last || last.id === lastSeen.current) return;
    lastSeen.current = last.id;
    if (last.userId === me || atBottom.current) scrollToBottom(true);
    else setShowJump(true);
  }, [last, me, scrollToBottom]);

  // 進入頁面與有新訊息時：把這個房間未讀的聊天通知標為已讀
  const unreadKey = myNotifications(state, roomId)
    .filter((n) => n.kind === "chat" && !n.readAt)
    .map((n) => n.id)
    .join(",");
  useEffect(() => {
    if (unreadKey) actions.markNotificationsRead(unreadKey.split(","));
  }, [unreadKey, actions]);

  if (!room) return null;

  const send = (text: string) => {
    const r = actions.sendMessage(roomId, text);
    if (!r.ok) toast(r.error, "error");
  };

  const mention = (p: Profile) => composer.current?.insertMention(p.displayName);

  const confirmRecall = (m: ChatMessage) => {
    const r = actions.deleteMessage(m.id);
    setRecall(null);
    if (r.ok) toast("已收回", "info");
    else toast(r.error, "error");
  };

  return (
    <Page>
      <ChatHeader roomName={room.name} members={members} />

      <div ref={list} role="log" aria-label="聊天訊息" className="pt-1 pb-2">
        {rows.length === 0 ? (
          <ChatEmpty onGreet={send} />
        ) : (
          <ul>
            {rows.map((row) =>
              row.kind === "interaction" ? (
                <MessageRow key={row.key} day={row.day}>
                  <InteractionBubble
                    item={row.item}
                    state={state}
                    onOpen={() => {
                      const t = row.item.post;
                      if (t.photo) setOpenPost({ roomId, kind: t.kind, id: t.id });
                      else setOpenText(t);
                    }}
                  />
                </MessageRow>
              ) : (
                <MessageRow key={row.key} day={row.day}>
                  <MessageBubble
                    message={row.message}
                    mine={row.message.userId === me}
                    sender={getProfile(state, row.message.userId)}
                    first={row.first}
                    last={row.last}
                    onRecall={setRecall}
                    people={people}
                    meId={me}
                    onMention={members.some((m) => m.userId === row.message.userId) ? mention : undefined}
                  />
                </MessageRow>
              ),
            )}
          </ul>
        )}
      </div>

      <PostSheet target={openPost} onClose={closePost} />
      <CommentSheet
        open={!!openText}
        onClose={() => setOpenText(null)}
        roomId={roomId}
        kind={shownText?.kind ?? "journal"}
        targetId={shownText?.id ?? ""}
        header={
          shownText && (
            <div className="mb-3 rounded-2xl bg-white p-3 ring-1 ring-line">
              <p className="text-[13px] font-semibold text-ink-500">
                {shownText.userId === me ? "我的心得" : `${getProfile(state, shownText.userId)?.displayName ?? "成員"} 的心得`}
              </p>
              <p className="mt-1 line-clamp-4 text-[15px] leading-relaxed whitespace-pre-wrap text-ink-900">{shownText.excerpt}</p>
            </div>
          )
        }
      />
      <RecallSheet message={recall} onClose={() => setRecall(null)} onConfirm={confirmRecall} />

      {dock &&
        createPortal(
          <ChatComposer
            ref={composer}
            roomId={roomId}
            members={others}
            showJump={showJump}
            onJump={() => scrollToBottom(true)}
            onSent={() => scrollToBottom(true)}
          />,
          dock,
        )}
    </Page>
  );
}

/** 日期分隔（今天／昨天／12 月 1 日）＋訊息 */
function MessageRow({ day, children }: { day: string | null; children: React.ReactNode }) {
  return (
    <>
      {day && (
        <li className="sticky top-14 z-10 flex justify-center pt-4 pb-1">
          <span className="rounded-full bg-sand-200/90 px-3 py-1 text-[12px] font-medium text-ink-700 backdrop-blur">
            {chatDayLabel(day)}
          </span>
        </li>
      )}
      {children}
    </>
  );
}
