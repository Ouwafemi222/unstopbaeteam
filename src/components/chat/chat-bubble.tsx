"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CheckCheck, Reply, Star } from "lucide-react";
import { RelativeTime } from "@/components/shared/relative-time";
import { cn } from "@/lib/utils";

type BubbleMessage = {
  id: string;
  body: string;
  created_at: string;
};

function pictureParts(body: string) {
  if (!body.startsWith("IMAGE|chat-images/")) return null;
  const rest = body.slice("IMAGE|".length);
  const breakAt = rest.indexOf("\n");
  const path = (breakAt === -1 ? rest : rest.slice(0, breakAt)).trim();
  const caption = breakAt === -1 ? "" : rest.slice(breakAt + 1).trim();
  if (!path.startsWith("chat-images/")) return null;
  return { path, caption };
}

function ChatPicture({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/team-chat/images?path=${encodeURIComponent(path)}`, { cache: "no-store" })
      .then((response) => response.json())
      .then((body: { url?: string | null }) => {
        if (!cancelled && body.url) setUrl(body.url);
        else if (!cancelled) setFailed(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [path]);

  if (failed || !url) return <p className="text-xs opacity-70">{failed ? "Picture unavailable" : "Picture"}</p>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="Shared picture" className="max-h-64 max-w-full rounded-xl object-contain" />
  );
}

export function ChatBubble({
  message,
  mine,
  replyText,
  reactions,
  starred,
  selecting,
  selected,
  onReply,
  onMenu,
  onToggle,
  onReact,
  receipt = null,
  deleted = false,
}: {
  message: BubbleMessage;
  mine: boolean;
  replyText: string | null;
  reactions: { emoji: string; count: number; mine: boolean }[];
  starred: boolean;
  selecting: boolean;
  selected: boolean;
  onReply: () => void;
  onMenu: (x: number, y: number) => void;
  onToggle: () => void;
  onReact: (emoji: string) => void;
  receipt?: "sent" | "online" | "seen" | null;
  deleted?: boolean;
}) {
  const drag = useRef<{ x: number; moved: number } | null>(null);
  const [shift, setShift] = useState(0);
  const picture = pictureParts(message.body);

  return (
    <div className={cn("flex min-w-0", mine ? "justify-end" : "justify-start")}>
      <div className="relative max-w-[80%] min-w-0">
        {Math.abs(shift) > 24 ? (
          <span className={cn("absolute top-1/2 -translate-y-1/2 text-[#7b1e3a]", mine ? "-left-7" : "-right-7")}>
            <Reply className="h-4 w-4" />
          </span>
        ) : null}
        <div
          onPointerDown={(event) => {
            if (selecting || event.button !== 0) return;
            drag.current = { x: event.clientX, moved: 0 };
          }}
          onPointerMove={(event) => {
            if (!drag.current) return;
            const moved = event.clientX - drag.current.x;
            drag.current.moved = moved;
            if (Math.abs(moved) < 8) return;
            setShift(Math.max(-88, Math.min(88, moved)));
          }}
          onPointerUp={() => {
            if (drag.current && Math.abs(drag.current.moved) > 64) onReply();
            drag.current = null;
            setShift(0);
          }}
          onPointerCancel={() => {
            drag.current = null;
            setShift(0);
          }}
          onContextMenu={(event) => {
            if (selecting) return;
            event.preventDefault();
            onMenu(event.clientX, event.clientY);
          }}
          onClick={() => {
            if (selecting) onToggle();
          }}
          style={{ transform: shift ? `translateX(${shift}px)` : undefined }}
          className={cn(
            "min-w-0 overflow-hidden rounded-2xl px-3 py-2 text-sm",
            mine ? "bg-[#7b1e3a] text-white" : "border border-neutral-200 bg-white text-neutral-800",
            selected && "ring-2 ring-[#7b1e3a]"
          )}
        >
          {deleted ? (
            <p className="italic opacity-80">This message was deleted</p>
          ) : (
            <>
              {replyText ? (
                <p className={cn("mb-1 truncate rounded-lg px-2 py-1 text-xs", mine ? "bg-white/15" : "bg-[#f6e8ec] text-[#5c1228]")}>
                  {replyText}
                </p>
              ) : null}
              {picture ? (
                <>
                  <ChatPicture path={picture.path} />
                  {picture.caption ? <p className="mt-2 whitespace-pre-wrap break-words">{picture.caption}</p> : null}
                </>
              ) : message.body.startsWith("STICKER|https://") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={message.body.slice("STICKER|".length)} alt="Sticker" className="h-28 w-28 object-contain" />
              ) : (
                <p className="whitespace-pre-wrap break-words">{message.body}</p>
              )}
            </>
          )}
          <span className="mt-1 flex items-center justify-end gap-1">
            {starred ? <Star className={cn("h-3 w-3", mine ? "fill-white" : "fill-[#7b1e3a] text-[#7b1e3a]")} /> : null}
            <RelativeTime iso={message.created_at} className={cn("block text-[11px]", mine ? "text-rose-100" : "text-neutral-400")} />
            {receipt ? (
              <span
                className={cn("inline-flex", receipt === "seen" ? "text-[#4ade80]" : mine ? "text-rose-100" : "text-neutral-400")}
                aria-label={receipt === "seen" ? "Seen" : receipt === "online" ? "Delivered" : "Sent"}
              >
                {receipt === "sent" ? <Check className="h-3.5 w-3.5" /> : <CheckCheck className="h-3.5 w-3.5" />}
              </span>
            ) : null}
          </span>
        </div>
        {reactions.length > 0 && !deleted ? (
          <div className={cn("mt-1 flex flex-wrap gap-1", mine ? "justify-end" : "justify-start")}>
            {reactions.map((reaction) => (
              <button
                key={reaction.emoji}
                type="button"
                onClick={() => onReact(reaction.emoji)}
                className={cn(
                  "rounded-full border px-1.5 py-0.5 text-xs",
                  reaction.mine ? "border-[#7b1e3a] bg-[#f6e8ec]" : "border-neutral-200 bg-white"
                )}
              >
                {reaction.emoji} {reaction.count}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
