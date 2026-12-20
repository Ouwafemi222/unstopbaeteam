"use client";

import { useEffect, useRef, useState } from "react";
import { CheckSquare, Copy, Flag, Forward, ImageIcon, ImagePlus, Loader2, Lock, MessageCircle, Pin, Reply, Smile, Star, Sticker, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { RelativeTime } from "@/components/shared/relative-time";
import { useChatUnread } from "@/components/chat/chat-unread";
import { armMessageAlerts, messagePreview } from "@/components/chat/chat-alert";
import { ChatBubble } from "@/components/chat/chat-bubble";
import { acceptFriendRequest, rememberOutgoing, useFriendRequests } from "@/components/chat/friend-requests";
import { OnlineDot, rememberSeen, useLastSeen, useOnlineMembers } from "@/components/chat/team-presence";
import { cn } from "@/lib/utils";

const EMOJIS = [
  "😀", "😁", "😂", "🤣", "😊", "😍", "😘", "😎",
  "🤝", "👍", "👏", "🙏", "💪", "🔥", "⭐", "🎉",
  "❤️", "💯", "✅", "👋", "😢", "😮", "🤔", "🚀",
];

export type ChatPerson = {
  id: string;
  name: string;
  kind: "team" | "sponsor" | "friend";
};

export type ChatThread = {
  id: string;
  otherId: string;
  otherName: string;
};

type ChatMessage = {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
  reply_to?: string | null;
  pinned_at?: string | null;
  deleted_at?: string | null;
};

type Reaction = { message_id: string; member_id: string; emoji: string };

const QUICK_REACT = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

function orderedPair(left: string, right: string) {
  return left < right
    ? { member_a: left, member_b: right }
    : { member_a: right, member_b: left };
}

function ChatBackdrop({
  meId,
  otherId,
  mine,
  theirs,
}: {
  meId: string;
  otherId: string;
  mine: string | null;
  theirs: string | null;
}) {
  const left = meId < otherId ? mine : theirs;
  const right = meId < otherId ? theirs : mine;
  if (!left && !right) return null;
  const single = left && right ? null : left || right;
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {single ? (
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url("${single}")` }} />
      ) : (
        <div className="absolute inset-0 flex">
          <div className="h-full w-1/2 bg-cover bg-center" style={{ backgroundImage: `url("${left}")` }} />
          <div className="h-full w-1/2 bg-cover bg-center" style={{ backgroundImage: `url("${right}")` }} />
        </div>
      )}
      <div className="chat-wallpaper-veil absolute inset-0" />
    </div>
  );
}

type WallpaperShot = { path: string; url: string } | null;

function keepWallpaper(current: WallpaperShot, next: WallpaperShot) {
  if (current?.path === next?.path) return current;
  return next;
}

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

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/team-chat/images?path=${encodeURIComponent(path)}`, { cache: "no-store" })
      .then((response) => response.json())
      .then((body: { url?: string | null }) => {
        if (!cancelled && body.url) setUrl(body.url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [path]);

  if (!url) return <p className="text-xs opacity-70">Picture</p>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="Shared picture" className="max-h-64 max-w-full rounded-xl object-contain" />
  );
}

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-orange px-1 text-[10px] font-bold text-white">
      {count > 99 ? "99+" : count}
    </span>
  );
}

export function TeamChatDesk({
  meId,
  team,
  sponsor,
  initialChats,
  setupError,
  openChatId = null,
}: {
  meId: string;
  team: ChatPerson[];
  sponsor: ChatPerson | null;
  initialChats: ChatThread[];
  setupError: string | null;
  openChatId?: string | null;
}) {
  const supabase = createClient();
  const { counts } = useChatUnread(meId);
  const { incoming, outgoing } = useFriendRequests(true);
  const online = useOnlineMembers();
  const lastSeen = useLastSeen();
  const [chats, setChats] = useState<ChatThread[]>(initialChats);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [addingId, setAddingId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [stickerOpen, setStickerOpen] = useState(false);
  const [stickerQuery, setStickerQuery] = useState("happy");
  const [stickers, setStickers] = useState<{ id: string; url: string }[]>([]);
  const [stickerNote, setStickerNote] = useState<string | null>(null);
  const [loadingStickers, setLoadingStickers] = useState(false);
  const [friendQuery, setFriendQuery] = useState("");
  const [friendHits, setFriendHits] = useState<ChatPerson[]>([]);
  const [searching, setSearching] = useState(false);
  const [myWallpaper, setMyWallpaper] = useState<WallpaperShot>(null);
  const [theirWallpaper, setTheirWallpaper] = useState<WallpaperShot>(null);
  const [wallpaperBusy, setWallpaperBusy] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const [pendingImage, setPendingImage] = useState<{ file: File; preview: string } | null>(null);
  const [replyTarget, setReplyTarget] = useState<ChatMessage | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; messageId: string; more: boolean } | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [starred, setStarred] = useState<string[]>([]);
  const [theirReadAt, setTheirReadAt] = useState<string | null>(null);
  const [forwardId, setForwardId] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const wallpaperInput = useRef<HTMLInputElement>(null);
  const typingChannel = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const lastTypingSent = useRef(0);

  const active = chats.find((chat) => chat.id === activeId) ?? null;
  const directKey = [sponsor?.id ?? "", ...team.map((person) => person.id)].filter(Boolean).sort().join(",");
  const directIds = new Set(directKey.split(",").filter(Boolean));
  const friends = chats.filter((chat) => !directIds.has(chat.otherId));

  useEffect(() => {
    armMessageAlerts();
  }, []);

  useEffect(() => {
    setPendingImage((current) => {
      if (current) URL.revokeObjectURL(current.preview);
      return null;
    });
    setReplyTarget(null);
    setMenu(null);
    setSelecting(false);
    setSelectedIds([]);
    setForwardId(null);
    setReactions([]);
    setStarred([]);
    setTheirReadAt(null);
  }, [activeId]);

  async function markRead(chatId: string) {
    const { error } = await supabase.from("team_chat_reads").upsert(
      { chat_id: chatId, member_id: meId, last_read_at: new Date().toISOString() },
      { onConflict: "chat_id,member_id" }
    );
    if (!error) {
      window.dispatchEvent(new Event("team-chat-read"));
      const at = new Date().toISOString();
      void typingChannel.current?.send({ type: "broadcast", event: "read", payload: { memberId: meId, at } });
    }
  }

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    let cancelled = false;

    async function load() {
      const rich = await supabase
        .from("team_chat_messages")
        .select("id, sender_id, body, created_at, reply_to, pinned_at, deleted_at")
        .eq("chat_id", activeId)
        .order("created_at", { ascending: true })
        .limit(200);
      const mid = rich.error
        ? await supabase
            .from("team_chat_messages")
            .select("id, sender_id, body, created_at, reply_to, pinned_at")
            .eq("chat_id", activeId)
            .order("created_at", { ascending: true })
            .limit(200)
        : null;
      const plain = rich.error && mid?.error
        ? await supabase
            .from("team_chat_messages")
            .select("id, sender_id, body, created_at")
            .eq("chat_id", activeId)
            .order("created_at", { ascending: true })
            .limit(200)
        : null;
      if (cancelled) return;
      if (plain?.error) {
        toast.error(plain.error.message);
        return;
      }
      const rows = ((plain?.data ?? mid?.data ?? rich.data) ?? []) as ChatMessage[];
      setMessages(rows.map((row) => (row.deleted_at ? { ...row, body: "" } : row)));
      await markRead(activeId as string);
      const extras = await fetch(`/api/team-chat/actions?chatId=${activeId}`, { cache: "no-store" });
      const body = (await extras.json().catch(() => null)) as { reactions?: Reaction[]; stars?: string[]; theirReadAt?: string | null } | null;
      if (cancelled || !body) return;
      setReactions(body.reactions ?? []);
      setStarred(body.stars ?? []);
      setTheirReadAt(body.theirReadAt ?? null);
    }

    load();
    const timer = window.setInterval(() => {
      void fetch(`/api/team-chat/actions?chatId=${activeId}`, { cache: "no-store" })
        .then((response) => response.json())
        .then((body: { reactions?: Reaction[]; stars?: string[]; theirReadAt?: string | null }) => {
          if (cancelled) return;
          if (!body) return;
          setReactions(body.reactions ?? []);
          setStarred(body.stars ?? []);
          setTheirReadAt(body.theirReadAt ?? null);
        })
        .catch(() => {});
    }, 12000);

    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      channel = supabase
        .channel(`team-chat-${activeId}-${Math.random().toString(36).slice(2, 8)}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "team_chat_messages",
            filter: `chat_id=eq.${activeId}`,
          },
          (payload) => {
            if (payload.eventType === "DELETE") {
              const id = (payload.old as { id?: string }).id;
              if (id) setMessages((prev) => prev.filter((item) => item.id !== id));
              return;
            }
            const row = { ...(payload.new as ChatMessage) };
            if (!row?.id) return;
            if (row.deleted_at) row.body = "";
            setMessages((prev) => {
              const index = prev.findIndex((item) => item.id === row.id);
              if (index === -1) return [...prev, row];
              const next = [...prev];
              next[index] = { ...next[index], ...row };
              return next;
            });
            if (payload.eventType === "INSERT" && row.sender_id !== meId) void markRead(activeId);
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "team_chat_reactions" },
          () => {
            void fetch(`/api/team-chat/actions?chatId=${activeId}`, { cache: "no-store" })
              .then((response) => response.json())
              .then((body: { reactions?: Reaction[]; stars?: string[]; theirReadAt?: string | null }) => {
                if (cancelled) return;
                setReactions(body.reactions ?? []);
                setStarred(body.stars ?? []);
                setTheirReadAt(body.theirReadAt ?? null);
              })
              .catch(() => {});
          }
        )
        .subscribe();
    } catch (error) {
      console.error(error);
    }

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [activeId, meId, supabase]);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [messages, activeId]);

  useEffect(() => {
    const query = friendQuery.trim();
    if (query.length < 2) {
      setFriendHits([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      const response = await fetch(`/api/team-chat/people?q=${encodeURIComponent(query)}`);
      const body = (await response.json().catch(() => ({ people: [] }))) as { people?: { id: string; name: string }[] };
      if (cancelled) return;
      setSearching(false);
      setFriendHits(
        (body.people ?? [])
          .filter((person) => !directIds.has(person.id))
          .map((person) => ({ id: person.id, name: person.name, kind: "friend" as const }))
      );
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [friendQuery, directKey]);

  useEffect(() => {
    if (!openChatId) return;
    if (chats.some((chat) => chat.id === openChatId)) setActiveId(openChatId);
  }, [openChatId, chats]);

  useEffect(() => {
    const otherId = active?.otherId;
    if (!otherId) return;
    const memberId = otherId;
    let cancelled = false;
    async function loadSeen() {
      const response = await fetch(`/api/team-chat/seen?memberId=${memberId}`, { cache: "no-store" });
      const body = (await response.json().catch(() => ({}))) as { at?: string | null };
      if (!cancelled && body.at) rememberSeen(memberId, body.at);
    }
    void loadSeen();
    const timer = setInterval(() => {
      void loadSeen();
    }, 30_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [active?.otherId]);

  useEffect(() => {
    const otherId = active?.otherId;
    let cancelled = false;
    async function loadWallpapers() {
      const query = otherId ? `?memberId=${encodeURIComponent(otherId)}` : "";
      const response = await fetch(`/api/team-chat/wallpaper${query}`, { cache: "no-store" });
      const body = (await response.json().catch(() => ({}))) as {
        mine?: WallpaperShot;
        theirs?: WallpaperShot;
      };
      if (cancelled) return;
      setMyWallpaper((current) => keepWallpaper(current, body.mine ?? null));
      setTheirWallpaper((current) => keepWallpaper(current, body.theirs ?? null));
    }
    void loadWallpapers();
    const timer = setInterval(() => {
      void loadWallpapers();
    }, 6000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [active?.otherId]);

  useEffect(() => {
    if (!activeId) {
      setOtherTyping(false);
      return;
    }
    const topic = `team-chat-typing-${activeId}`;
    const stuck = supabase.getChannels().find((item) => item.topic === `realtime:${topic}`);
    if (stuck) void supabase.removeChannel(stuck);
    const channel = supabase.channel(topic, { config: { broadcast: { self: false } } });
    typingChannel.current = channel;
    let hide: ReturnType<typeof setTimeout> | undefined;
    try {
      channel.on("broadcast", { event: "wallpaper" }, () => {
        const otherId = active?.otherId;
        const query = otherId ? `?memberId=${encodeURIComponent(otherId)}` : "";
        void fetch(`/api/team-chat/wallpaper${query}`, { cache: "no-store" })
          .then((response) => response.json())
          .then((body: { mine?: WallpaperShot; theirs?: WallpaperShot }) => {
            setMyWallpaper((current) => keepWallpaper(current, body.mine ?? null));
            setTheirWallpaper((current) => keepWallpaper(current, body.theirs ?? null));
          })
          .catch(() => {});
      });
      channel.on("broadcast", { event: "read" }, ({ payload }) => {
        const who = typeof payload?.memberId === "string" ? payload.memberId : "";
        const at = typeof payload?.at === "string" ? payload.at : "";
        if (!who || who === meId || !at) return;
        setTheirReadAt((current) => {
          if (!current) return at;
          return new Date(at).getTime() >= new Date(current).getTime() ? at : current;
        });
      });
      channel.on("broadcast", { event: "typing" }, ({ payload }) => {
        const who = typeof payload?.memberId === "string" ? payload.memberId : "";
        if (!who || who === meId) return;
        setOtherTyping(true);
        if (hide) clearTimeout(hide);
        hide = setTimeout(() => setOtherTyping(false), 2500);
      });
      channel.subscribe();
    } catch (error) {
      console.error(error);
    }
    return () => {
      typingChannel.current = null;
      if (hide) clearTimeout(hide);
      setOtherTyping(false);
      void supabase.removeChannel(channel);
    };
  }, [activeId, meId, supabase]);

  function notifyTyping(value: string) {
    if (!activeId || !value.trim()) return;
    const now = Date.now();
    if (now - lastTypingSent.current < 800) return;
    lastTypingSent.current = now;
    const channel = typingChannel.current;
    if (!channel) return;
    void channel.send({ type: "broadcast", event: "typing", payload: { memberId: meId } });
  }

  async function chooseWallpaper(file: File | null) {
    if (!file) return;
    setWallpaperBusy(true);
    const form = new FormData();
    form.set("file", file);
    const response = await fetch("/api/team-chat/wallpaper", { method: "POST", body: form });
    const body = (await response.json().catch(() => ({}))) as { path?: string; url?: string; error?: string };
    setWallpaperBusy(false);
    if (!response.ok || !body.path || !body.url) {
      toast.error(body.error || "Could not set that wallpaper");
      return;
    }
    setMyWallpaper({ path: body.path, url: body.url });
    void typingChannel.current?.send({ type: "broadcast", event: "wallpaper", payload: { memberId: meId } });
  }

  async function clearWallpaper() {
    setWallpaperBusy(true);
    const response = await fetch("/api/team-chat/wallpaper", { method: "DELETE" });
    setWallpaperBusy(false);
    if (!response.ok) {
      toast.error("Could not remove the wallpaper");
      return;
    }
    setMyWallpaper(null);
    void typingChannel.current?.send({ type: "broadcast", event: "wallpaper", payload: { memberId: meId } });
  }

  function chatFor(personId: string) {
    return chats.find((chat) => chat.otherId === personId) ?? null;
  }

  async function addPerson(person: ChatPerson) {
    const existing = chatFor(person.id);
    if (existing) {
      setActiveId(existing.id);
      setFriendQuery("");
      setFriendHits([]);
      return;
    }
    setAddingId(person.id);
    const pair = orderedPair(meId, person.id);
    const { data, error } = await supabase
      .from("team_chats")
      .insert({ ...pair, created_by: meId })
      .select("id")
      .single();
    setAddingId(null);
    if (error || !data) {
      toast.error(error?.message || "Could not add this person to chat");
      return;
    }
    const thread = { id: data.id as string, otherId: person.id, otherName: person.name };
    setChats((prev) => [thread, ...prev.filter((chat) => chat.id !== thread.id)]);
    setActiveId(thread.id);
    setFriendQuery("");
    setFriendHits([]);
  }

  async function sendFriendRequest(person: ChatPerson) {
    setAddingId(person.id);
    const response = await fetch("/api/team-chat/friends", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "request", memberId: person.id }),
    });
    const body = (await response.json().catch(() => ({}))) as { error?: string; pending?: boolean; name?: string };
    setAddingId(null);
    if (!response.ok) {
      toast.error(body.error || "Could not send the friend request");
      return;
    }
    rememberOutgoing({ id: `local-${person.id}`, memberId: person.id, name: body.name || person.name });
    setFriendQuery("");
    setFriendHits([]);
    toast.success("Friend request sent");
  }

  async function acceptRequest(memberId: string, name: string) {
    setAddingId(memberId);
    const result = await acceptFriendRequest(memberId);
    setAddingId(null);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    const thread = { id: result.chatId, otherId: memberId, otherName: result.name || name };
    setChats((prev) => [thread, ...prev.filter((chat) => chat.otherId !== memberId)]);
    setActiveId(thread.id);
    toast.success("Friend request accepted");
  }

  async function sendMessage(event: React.FormEvent) {
    event.preventDefault();
    const caption = draft.trim();
    const file = pendingImage?.file ?? null;
    if (!activeId || sending || (!caption && !file)) return;
    setSending(true);

    let body = caption;
    if (file) {
      const form = new FormData();
      form.set("chatId", activeId);
      form.set("file", file);
      const uploaded = await fetch("/api/team-chat/images", { method: "POST", body: form });
      const saved = (await uploaded.json().catch(() => ({}))) as { path?: string; error?: string };
      if (!uploaded.ok || !saved.path) {
        setSending(false);
        toast.error(saved.error || "Could not add that picture");
        return;
      }
      const room = Math.max(0, 1900 - saved.path.length);
      const note = caption.slice(0, room);
      body = note ? `IMAGE|${saved.path}\n${note}` : `IMAGE|${saved.path}`;
    }

    const sent = await postChat(body);
    setSending(false);
    if (!sent) return;
    setDraft("");
    setEmojiOpen(false);
    setReplyTarget(null);
    setPendingImage((current) => {
      if (current) URL.revokeObjectURL(current.preview);
      return null;
    });
  }

  async function postChat(body: string) {
    if (!activeId) return false;
    const replyId = replyTarget?.id ?? null;
    const base = { chat_id: activeId, sender_id: meId, body };
    const withReply = replyId ? { ...base, reply_to: replyId } : base;
    let result = await supabase
      .from("team_chat_messages")
      .insert(withReply)
      .select("id, sender_id, body, created_at, reply_to, pinned_at")
      .single();
    if (result.error && /reply_to|pinned_at|schema cache/i.test(result.error.message)) {
      if (replyId) {
        toast.error("Run the new chat menu SQL so a reply can stay attached. The message was sent on its own.");
      }
      result = await supabase.from("team_chat_messages").insert(base).select("id, sender_id, body, created_at").single();
    }
    if (result.error || !result.data) {
      toast.error(result.error?.message || "Could not send that message");
      return false;
    }
    const row = result.data as ChatMessage;
    setMessages((prev) => (prev.some((item) => item.id === row.id) ? prev : [...prev, row]));
    setReplyTarget(null);
    return true;
  }

  function stagePicture(file: File) {
    const ext = file.type.includes("jpeg") ? "jpg" : file.type.includes("webp") ? "webp" : file.type.includes("gif") ? "gif" : "png";
    const named = file.name.includes(".") ? file : new File([file], `screenshot.${ext}`, { type: file.type || "image/png" });
    const preview = URL.createObjectURL(named);
    setPendingImage((current) => {
      if (current) URL.revokeObjectURL(current.preview);
      return { file: named, preview };
    });
  }

  function clearPendingImage() {
    setPendingImage((current) => {
      if (current) URL.revokeObjectURL(current.preview);
      return null;
    });
  }

  function pastePicture(event: React.ClipboardEvent) {
    const fromFiles = Array.from(event.clipboardData.files).find((item) => item.type.startsWith("image/"));
    const fromItems = Array.from(event.clipboardData.items)
      .filter((item) => item.type.startsWith("image/"))
      .map((item) => item.getAsFile())
      .find((item): item is File => Boolean(item));
    const file = fromFiles || fromItems;
    if (!file) return;
    event.preventDefault();
    stagePicture(file);
  }

  function addEmoji(emoji: string) {
    const field = inputRef.current;
    const start = field?.selectionStart ?? draft.length;
    const end = field?.selectionEnd ?? draft.length;
    const next = `${draft.slice(0, start)}${emoji}${draft.slice(end)}`.slice(0, 2000);
    setDraft(next);
    requestAnimationFrame(() => {
      field?.focus();
      const pos = start + emoji.length;
      field?.setSelectionRange(pos, pos);
    });
  }

  function personRow(person: ChatPerson) {
    const thread = chatFor(person.id);
    const open = thread?.id === activeId;
    const unread = thread ? counts[thread.id] ?? 0 : 0;
    if (thread) {
      return (
        <li key={`${person.kind}-${person.id}`}>
          <button
            type="button"
            onClick={() => setActiveId(thread.id)}
            className={cn(
              "flex w-full items-center justify-between gap-3 rounded-2xl border bg-white p-3 text-left hover:border-[#7b1e3a] hover:bg-[#f6e8ec]",
              open ? "border-[#7b1e3a]" : "border-neutral-200"
            )}
          >
            <span className={cn("flex min-w-0 items-center gap-2 text-sm font-semibold", open ? "text-[#7b1e3a]" : "text-neutral-900")}>
              {online.has(person.id) ? <OnlineDot /> : null}
              <span className="truncate">{person.name}</span>
              <CountBadge count={unread} />
            </span>
            <span className="shrink-0 text-xs font-medium text-[#7b1e3a]">Open chat</span>
          </button>
        </li>
      );
    }
    return (
      <li key={`${person.kind}-${person.id}`} className="rounded-2xl border border-neutral-200 bg-white p-3">
        <div className="flex items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-2 truncate text-sm font-semibold text-neutral-900">
            {online.has(person.id) ? <OnlineDot /> : null}
            <span className="truncate">{person.name}</span>
          </p>
          <Button type="button" size="sm" disabled={addingId === person.id} onClick={() => addPerson(person)}>
            {addingId === person.id ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {person.kind === "friend" ? "Add as friend" : "Add this to chat"}
          </Button>
        </div>
      </li>
    );
  }

  async function loadStickers(query: string) {
    setLoadingStickers(true);
    const response = await fetch(`/api/team-chat/stickers?q=${encodeURIComponent(query)}`);
    const body = (await response.json().catch(() => ({ stickers: [] }))) as {
      stickers?: { id: string; url: string }[];
      error?: string;
    };
    setLoadingStickers(false);
    setStickers(body.stickers ?? []);
    setStickerNote(
      body.error === "missing_key"
        ? "Add STIPOP_API_KEY on Vercel, then redeploy. The key comes from the Stipop dashboard after you create an application."
        : body.error === "bad_key"
          ? "Stipop rejected that API key. Copy the key from your Stipop application and update Vercel."
          : body.error
            ? "Stickers could not load. Search again in a moment."
            : (body.stickers ?? []).length === 0
              ? "No stickers for that word."
              : null
    );
  }

  async function sendSticker(sticker: { id: string; url: string }) {
    if (!activeId || sending) return;
    if (!sticker.url.startsWith("https://")) return;
    setSending(true);
    const sent = await postChat(`STICKER|${sticker.url}`);
    setSending(false);
    if (!sent) return;
    void fetch("/api/team-chat/stickers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stickerId: sticker.id, q: stickerQuery.trim() }),
    });
    setStickerOpen(false);
  }

  async function runAction(payload: { action: string; messageId: string; emoji?: string; chatId?: string }) {
    const response = await fetch("/api/team-chat/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => ({}))) as {
      error?: string;
      deleted?: boolean;
      deletedAt?: string;
      reported?: boolean;
      forwarded?: boolean;
      reactions?: Reaction[];
      stars?: string[];
      pinned?: { id: string; pinned_at: string | null } | null;
    };
    if (!response.ok) {
      toast.error(body.error || "That could not be done");
      return;
    }
    if (body.deleted) {
      const deletedAt = body.deletedAt ?? new Date().toISOString();
      setMessages((prev) =>
        prev.map((item) => (item.id === payload.messageId ? { ...item, deleted_at: deletedAt, body: "" } : item))
      );
      return;
    }
    if (body.reported) {
      toast.success("Report sent");
      return;
    }
    if (body.forwarded) {
      toast.success("Forwarded");
      return;
    }
    if (body.reactions) setReactions(body.reactions);
    if (body.stars) setStarred(body.stars);
    if (body.pinned) {
      setMessages((prev) =>
        prev.map((item) => (item.id === body.pinned?.id ? { ...item, pinned_at: body.pinned?.pinned_at ?? null } : item))
      );
    }
  }

  function toggleSelected(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  async function copyMessages(ids: string[]) {
    const text = messages
      .filter((item) => ids.includes(item.id))
      .map((item) => (item.deleted_at ? "This message was deleted" : messagePreview(item.body)))
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied");
    } catch {
      toast.error("Could not copy that");
    }
  }

  const menuMessage = messages.find((item) => item.id === menu?.messageId) ?? null;
  const forwardMessage = messages.find((item) => item.id === forwardId) ?? null;
  const pinned = messages.filter((item) => item.pinned_at);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-3 overflow-hidden">
      {incoming.length > 0 ? (
        <div className="shrink-0 rounded-3xl border-2 border-[#7b1e3a] bg-[#f6e8ec] p-4">
          <p className="text-sm font-bold text-[#5c1228]">Friend request</p>
          <ul className="mt-3 space-y-2">
            {incoming.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-[#5c1228]">{item.name} sent you a friend request</p>
                <Button type="button" size="sm" disabled={addingId === item.memberId} onClick={() => acceptRequest(item.memberId, item.name)}>
                  Accept
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-4 overflow-hidden lg:grid-cols-[320px_minmax(0,1fr)]">
      <aside className={cn("h-full min-h-0 space-y-5 overflow-y-auto", active ? "hidden lg:block" : "block")}>
        {setupError ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Team chat is not ready in the database yet. Run the team chat SQL once, then refresh.
          </div>
        ) : null}

        <section className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#7b1e3a]">Your team</h2>
          {team.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-neutral-200 px-4 py-6 text-sm text-neutral-500">
              People who join with you as their sponsor show here first.
            </p>
          ) : (
            <ul className="space-y-2">{team.map(personRow)}</ul>
          )}
        </section>

        {sponsor ? (
          <section className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-500">Your sponsor</h2>
            <ul className="space-y-2">{personRow(sponsor)}</ul>
          </section>
        ) : null}

        <section className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-500">Friends</h2>
          <input
            value={friendQuery}
            onChange={(event) => setFriendQuery(event.target.value)}
            placeholder="Add a friend by name"
            className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-[#7b1e3a]"
          />
          {searching ? <p className="text-xs text-neutral-400">Looking...</p> : null}
          {friendHits.length > 0 ? (
            <ul className="space-y-2">
              {friendHits.map((person) => {
                const sent = outgoing.some((item) => item.memberId === person.id);
                return (
                  <li key={person.id} className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-3">
                    <p className="flex min-w-0 items-center gap-2 truncate text-sm font-semibold text-neutral-900">
                      {online.has(person.id) ? <OnlineDot /> : null}
                      <span className="truncate">{person.name}</span>
                    </p>
                    {sent ? (
                      <span className="shrink-0 text-xs font-semibold text-[#7b1e3a]">Friend request sent</span>
                    ) : (
                      <Button type="button" size="sm" disabled={addingId === person.id} onClick={() => sendFriendRequest(person)}>
                        {addingId === person.id ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                        Send request
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : null}
          {outgoing.length > 0 ? (
            <ul className="space-y-2">
              {outgoing.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-[#7b1e3a]/30 bg-white p-3">
                  <p className="flex min-w-0 items-center gap-2 truncate text-sm font-semibold text-neutral-900">
                    {online.has(item.memberId) ? <OnlineDot /> : null}
                    <span className="truncate">{item.name}</span>
                  </p>
                  <span className="shrink-0 text-xs font-semibold text-[#7b1e3a]">Friend request sent</span>
                </li>
              ))}
            </ul>
          ) : null}
          {friends.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-neutral-200 px-4 py-4 text-sm text-neutral-500">
              Someone outside your direct team can be added here, then they stay in this list.
            </p>
          ) : (
            <ul className="space-y-2">
              {friends.map((chat) =>
                personRow({ id: chat.otherId, name: chat.otherName, kind: "friend" })
              )}
            </ul>
          )}
        </section>
      </aside>

      <section className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-3xl border border-neutral-200 bg-white">
        <div className="min-w-0 shrink-0 border-b border-neutral-100 px-3 py-3">
          <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-[#7b1e3a]">Your team</p>
          <div className="mt-2 flex min-w-0 gap-2 overflow-x-auto pb-1">
            {[...team, ...(sponsor ? [sponsor] : [])]
              .sort(
                (a, b) =>
                  Number(online.has(b.id)) - Number(online.has(a.id)) ||
                  (a.name || "").localeCompare(b.name || "")
              )
              .map((person) => {
                const thread = chatFor(person.id);
                const open = thread?.id === activeId;
                const isOnline = online.has(person.id);
                return (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => (thread ? setActiveId(thread.id) : addPerson(person))}
                    className={cn(
                      "flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-sm font-semibold",
                      open ? "border-[#7b1e3a] bg-[#7b1e3a] text-white" : "border-neutral-200 bg-white text-neutral-900 hover:border-[#7b1e3a]"
                    )}
                  >
                    {isOnline ? <OnlineDot /> : <span className="inline-block h-3 w-3 rounded-full bg-neutral-300" />}
                    {person.name}
                  </button>
                );
              })}
          </div>
        </div>
        {active ? (
          <>
            <div className="flex shrink-0 items-center gap-3 border-b border-neutral-100 px-4 py-3">
              <button
                type="button"
                className="text-sm font-semibold text-[#7b1e3a] lg:hidden"
                onClick={() => setActiveId(null)}
              >
                Back
              </button>
              <div className="min-w-0">
                <p className="font-semibold text-neutral-900">{active.otherName}</p>
                {otherTyping ? (
                  <p className="mt-0.5 text-xs font-medium text-[#7b1e3a]">typing...</p>
                ) : online.has(active.otherId) ? (
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-[#15803d]">
                    <span className="inline-block h-2 w-2 rounded-full bg-[#16a34a]" />
                    Online
                  </p>
                ) : lastSeen[active.otherId] ? (
                  <p className="mt-0.5 text-xs text-neutral-500">
                    Last seen <RelativeTime iso={lastSeen[active.otherId]} />
                  </p>
                ) : (
                  <p className="mt-0.5 text-xs text-neutral-400">Offline</p>
                )}
                <p className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-[#5c1228]">
                  <Lock className="h-3 w-3" />
                  Encrypted. Only the two of you can see this chat.
                </p>
              </div>
              <div className="ml-auto flex items-center gap-2">
                <input
                  ref={wallpaperInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    event.target.value = "";
                    void chooseWallpaper(file);
                  }}
                />
                <button
                  type="button"
                  onClick={() => wallpaperInput.current?.click()}
                  disabled={wallpaperBusy}
                  className="flex h-9 items-center gap-1.5 rounded-xl border border-neutral-200 px-2.5 text-xs font-semibold text-[#7b1e3a]"
                  aria-label="Upload wallpaper"
                >
                  {wallpaperBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                  Wallpaper
                </button>
                {myWallpaper ? (
                  <button type="button" onClick={() => void clearWallpaper()} className="text-xs font-semibold text-neutral-500">
                    Remove
                  </button>
                ) : null}
              </div>
            </div>
            <div className="relative min-h-0 flex-1 overflow-hidden bg-[#06101c]">
              <ChatBackdrop
                meId={meId}
                otherId={active.otherId}
                mine={myWallpaper?.url ?? null}
                theirs={theirWallpaper?.url ?? null}
              />
            <div
              ref={scroller}
              className="absolute inset-0 overflow-x-hidden overflow-y-auto overscroll-contain"
            >
              <div className="flex min-h-full flex-col justify-end gap-3 px-4 py-4">
              {pinned.length > 0 ? (
                <div className="sticky top-0 z-10 space-y-1 rounded-xl bg-white/90 p-2 text-xs text-[#5c1228]">
                  {pinned.map((item) => (
                    <p key={item.id} className="flex items-center gap-1 truncate">
                      <Pin className="h-3 w-3 shrink-0" />
                      {messagePreview(item.body)}
                    </p>
                  ))}
                </div>
              ) : null}
              {messages.length === 0 ? (
                <p className="py-6 text-center text-sm text-neutral-500">
                  This space is open. Send the first message to {active.otherName}.
                </p>
              ) : (
                messages.map((message) => {
                  const mine = message.sender_id === meId;
                  const quoted = message.reply_to ? messages.find((item) => item.id === message.reply_to) : null;
                  const replyText = quoted ? (quoted.deleted_at ? "This message was deleted" : messagePreview(quoted.body)) : null;
                  const grouped = new Map<string, { emoji: string; count: number; mine: boolean }>();
                  for (const reaction of reactions.filter((item) => item.message_id === message.id)) {
                    const current = grouped.get(reaction.emoji) ?? { emoji: reaction.emoji, count: 0, mine: false };
                    current.count += 1;
                    if (reaction.member_id === meId) current.mine = true;
                    grouped.set(reaction.emoji, current);
                  }
                  const seenAt = theirReadAt ? new Date(theirReadAt).getTime() : 0;
                  const receipt = !mine
                    ? null
                    : seenAt >= new Date(message.created_at).getTime()
                      ? "seen"
                      : online.has(active.otherId)
                        ? "online"
                        : "sent";
                  return (
                    <ChatBubble
                      key={message.id}
                      message={message}
                      mine={mine}
                      replyText={replyText}
                      reactions={[...grouped.values()]}
                      starred={starred.includes(message.id)}
                      selecting={selecting}
                      selected={selectedIds.includes(message.id)}
                      receipt={receipt}
                      deleted={Boolean(message.deleted_at)}
                      onReply={() => {
                        setReplyTarget(message);
                        setMenu(null);
                        inputRef.current?.focus();
                      }}
                      onMenu={(x, y) => setMenu({ x, y, messageId: message.id, more: false })}
                      onToggle={() => toggleSelected(message.id)}
                      onReact={(emoji) => void runAction({ action: "react", messageId: message.id, emoji })}
                    />
                  );
                })
              )}
              </div>
            </div>
            </div>
            <form onSubmit={sendMessage} onPaste={pastePicture} className="shrink-0 border-t border-neutral-100 p-3">
              {selecting ? (
                <div className="mb-2 flex items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-[#5c1228]">{selectedIds.length} selected</span>
                  <div className="flex gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => void copyMessages(selectedIds)}>
                      Copy
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        for (const id of selectedIds) {
                          const row = messages.find((item) => item.id === id);
                          if (row?.sender_id === meId) void runAction({ action: "delete", messageId: id });
                        }
                        setSelecting(false);
                        setSelectedIds([]);
                      }}
                    >
                      Delete
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelecting(false);
                        setSelectedIds([]);
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : null}
              {replyTarget ? (
                <div className="mb-2 flex items-center justify-between gap-2 rounded-xl bg-[#f6e8ec] px-3 py-2 text-xs text-[#5c1228]">
                  <p className="min-w-0 truncate">Replying to {messagePreview(replyTarget.body)}</p>
                  <button type="button" onClick={() => setReplyTarget(null)} aria-label="Cancel reply">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : null}
              {stickerOpen ? (
                <div className="mb-2 rounded-2xl bg-[#f6e8ec] p-2">
                  <div className="flex gap-2">
                    <input
                      value={stickerQuery}
                      onChange={(event) => setStickerQuery(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          void loadStickers(stickerQuery.trim() || "happy");
                        }
                      }}
                      placeholder="Search stickers"
                      className="min-w-0 flex-1 rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none"
                    />
                    <Button type="button" size="sm" onClick={() => loadStickers(stickerQuery.trim() || "happy")}>
                      Search
                    </Button>
                  </div>
                  {stickerNote ? <p className="mt-2 text-xs text-[#5c1228]">{stickerNote}</p> : null}
                  {loadingStickers ? <p className="mt-2 text-xs text-neutral-500">Loading stickers...</p> : null}
                  <div className="mt-2 grid max-h-48 grid-cols-6 gap-1 overflow-y-auto">
                    {stickers.map((sticker) => (
                      <button
                        key={sticker.id}
                        type="button"
                        onClick={() => sendSticker(sticker)}
                        className="rounded-lg bg-white p-1 hover:ring-2 hover:ring-[#7b1e3a]"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={sticker.url} alt="" className="h-12 w-full object-contain" />
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              {emojiOpen ? (
                <div className="mb-2 grid grid-cols-8 gap-1 rounded-2xl bg-[#f6e8ec] p-2">
                  {EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => addEmoji(emoji)}
                      className="rounded-lg py-1 text-xl hover:bg-white"
                      aria-label={`Add ${emoji}`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              ) : null}
              {pendingImage ? (
                <div className="mb-2 flex items-start gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={pendingImage.preview} alt="Picture to send" className="h-20 w-20 rounded-xl object-cover" />
                  <button
                    type="button"
                    onClick={clearPendingImage}
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-neutral-200 text-neutral-500"
                    aria-label="Remove picture"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : null}
              <div className="flex gap-2">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    event.target.value = "";
                    if (file) stagePicture(file);
                  }}
                  id="chat-picture"
                />
                <button
                  type="button"
                  onClick={() => document.getElementById("chat-picture")?.click()}
                  disabled={sending}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-neutral-200 text-[#7b1e3a]"
                  aria-label="Attach a picture"
                >
                  <ImageIcon className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmojiOpen(false);
                    setStickerOpen((open) => {
                      const next = !open;
                      if (next && stickers.length === 0) void loadStickers(stickerQuery.trim() || "happy");
                      return next;
                    });
                  }}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-neutral-200 text-[#7b1e3a]"
                  aria-label="Stickers"
                >
                  <Sticker className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStickerOpen(false);
                    setEmojiOpen((open) => !open);
                  }}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-neutral-200 text-[#7b1e3a]"
                  aria-label="Emoji"
                >
                  <Smile className="h-5 w-5" />
                </button>
                <input
                  ref={inputRef}
                  value={draft}
                  onChange={(event) => {
                    setDraft(event.target.value);
                    notifyTyping(event.target.value);
                  }}
                  maxLength={2000}
                  placeholder={pendingImage ? "Add a note about this picture" : `Message ${active.otherName}`}
                  className="min-w-0 flex-1 rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-[#7b1e3a]"
                />
                <Button type="submit" disabled={sending || (!draft.trim() && !pendingImage)}>
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Send
                </Button>
              </div>
            </form>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <MessageCircle className="mb-3 h-8 w-8 text-[#7b1e3a]" />
            <h2 className="text-lg font-semibold text-neutral-900">No chat open</h2>
            <p className="mt-2 max-w-sm text-sm text-neutral-500">
              Add a team member or a friend, then click their name. The number on a name is how many new messages they sent.
            </p>
          </div>
        )}
      </section>
      {menu && menuMessage ? (
        <button type="button" className="fixed inset-0 z-40 cursor-default" aria-label="Close menu" onClick={() => setMenu(null)} />
      ) : null}
      {menu && menuMessage ? (
        <div
          className="fixed z-50 w-56 overflow-hidden rounded-2xl border border-neutral-200 bg-white py-1 shadow-xl"
          style={{ left: Math.min(menu.x, window.innerWidth - 240), top: Math.min(menu.y, window.innerHeight - 360) }}
        >
          <div className="flex items-center justify-between gap-1 border-b border-neutral-100 px-2 py-1.5">
            {QUICK_REACT.map((emoji) => (
              <button
                key={emoji}
                type="button"
                className="rounded-full px-1 text-lg hover:bg-[#f6e8ec]"
                onClick={() => {
                  void runAction({ action: "react", messageId: menuMessage.id, emoji });
                  setMenu(null);
                }}
              >
                {emoji}
              </button>
            ))}
            <button
              type="button"
              className="rounded-full px-1 text-sm font-bold text-neutral-500"
              onClick={() => setMenu({ ...menu, more: !menu.more })}
              aria-label="More reactions"
            >
              +
            </button>
          </div>
          {menu.more ? (
            <div className="grid grid-cols-8 gap-1 border-b border-neutral-100 p-2">
              {EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className="rounded py-0.5 text-lg hover:bg-[#f6e8ec]"
                  onClick={() => {
                    void runAction({ action: "react", messageId: menuMessage.id, emoji });
                    setMenu(null);
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          ) : null}
          {(
            [
              { label: "Reply", icon: Reply, run: () => setReplyTarget(menuMessage) },
              { label: "Copy", icon: Copy, run: () => void copyMessages([menuMessage.id]) },
              { label: "Forward", icon: Forward, run: () => setForwardId(menuMessage.id) },
              { label: menuMessage.pinned_at ? "Unpin" : "Pin", icon: Pin, run: () => void runAction({ action: "pin", messageId: menuMessage.id }) },
              { label: starred.includes(menuMessage.id) ? "Unstar" : "Star", icon: Star, run: () => void runAction({ action: "star", messageId: menuMessage.id }) },
              {
                label: "Select",
                icon: CheckSquare,
                run: () => {
                  setSelecting(true);
                  setSelectedIds([menuMessage.id]);
                },
              },
              { label: "Report", icon: Flag, run: () => void runAction({ action: "report", messageId: menuMessage.id }) },
              ...(menuMessage.sender_id === meId
                ? [{ label: "Delete", icon: Trash2, run: () => void runAction({ action: "delete", messageId: menuMessage.id }) }]
                : []),
            ] as { label: string; icon: typeof Reply; run: () => void }[]
          ).map((item) => (
            <button
              key={item.label}
              type="button"
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-neutral-800 hover:bg-[#f6e8ec]"
              onClick={() => {
                item.run();
                setMenu(null);
              }}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
      {forwardMessage ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-4 shadow-xl">
            <p className="font-semibold text-neutral-900">Forward to</p>
            <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto">
              {chats
                .filter((chat) => chat.id !== activeId)
                .map((chat) => (
                  <li key={chat.id}>
                    <button
                      type="button"
                      className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-left text-sm font-semibold hover:border-[#7b1e3a]"
                      onClick={() => {
                        void runAction({ action: "forward", messageId: forwardMessage.id, chatId: chat.id });
                        setForwardId(null);
                      }}
                    >
                      {chat.otherName}
                    </button>
                  </li>
                ))}
            </ul>
            {chats.filter((chat) => chat.id !== activeId).length === 0 ? (
              <p className="mt-3 text-sm text-neutral-500">Open another chat first, then you can forward into it.</p>
            ) : null}
            <Button type="button" variant="outline" className="mt-3" onClick={() => setForwardId(null)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}
    </div>
    </div>
  );
}
