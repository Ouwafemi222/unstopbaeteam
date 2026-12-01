"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { RelativeTime } from "@/components/shared/relative-time";
import { cn } from "@/lib/utils";

export type ChatPerson = {
  id: string;
  name: string;
  kind: "team" | "sponsor";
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
};

function orderedPair(left: string, right: string) {
  return left < right
    ? { member_a: left, member_b: right }
    : { member_a: right, member_b: left };
}

export function TeamChatDesk({
  meId,
  team,
  sponsor,
  initialChats,
  setupError,
}: {
  meId: string;
  team: ChatPerson[];
  sponsor: ChatPerson | null;
  initialChats: ChatThread[];
  setupError: string | null;
}) {
  const supabase = createClient();
  const [chats, setChats] = useState<ChatThread[]>(initialChats);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [addingId, setAddingId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  const active = chats.find((chat) => chat.id === activeId) ?? null;

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    let cancelled = false;

    async function load() {
      const { data, error } = await supabase
        .from("team_chat_messages")
        .select("id, sender_id, body, created_at")
        .eq("chat_id", activeId)
        .order("created_at", { ascending: true })
        .limit(200);
      if (cancelled) return;
      if (error) {
        toast.error(error.message);
        return;
      }
      setMessages((data ?? []) as ChatMessage[]);
    }

    load();

    const channel = supabase
      .channel(`team-chat-${activeId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "team_chat_messages",
          filter: `chat_id=eq.${activeId}`,
        },
        (payload) => {
          const row = payload.new as ChatMessage;
          if (!row?.id) return;
          setMessages((prev) => (prev.some((item) => item.id === row.id) ? prev : [...prev, row]));
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [activeId, supabase]);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [messages, activeId]);

  function chatFor(personId: string) {
    return chats.find((chat) => chat.otherId === personId) ?? null;
  }

  async function addPerson(person: ChatPerson) {
    const existing = chatFor(person.id);
    if (existing) {
      setActiveId(existing.id);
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
  }

  async function sendMessage(event: React.FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!activeId || !body || sending) return;
    setSending(true);
    const { data, error } = await supabase
      .from("team_chat_messages")
      .insert({ chat_id: activeId, sender_id: meId, body })
      .select("id, sender_id, body, created_at")
      .single();
    setSending(false);
    if (error || !data) {
      toast.error(error?.message || "Could not send that message");
      return;
    }
    setDraft("");
    const row = data as ChatMessage;
    setMessages((prev) => (prev.some((item) => item.id === row.id) ? prev : [...prev, row]));
  }

  function personRow(person: ChatPerson) {
    const thread = chatFor(person.id);
    const open = thread?.id === activeId;
    return (
      <li key={person.id} className="rounded-2xl border border-neutral-200 bg-white p-3">
        <div className="flex items-center justify-between gap-3">
          {thread ? (
            <button
              type="button"
              onClick={() => setActiveId(thread.id)}
              className={cn("min-w-0 text-left text-sm font-semibold", open ? "text-[#7b1e3a]" : "text-neutral-900")}
            >
              {person.name}
            </button>
          ) : (
            <p className="min-w-0 truncate text-sm font-semibold text-neutral-900">{person.name}</p>
          )}
          {thread ? (
            <span className="shrink-0 text-xs font-medium text-[#7b1e3a]">In chat</span>
          ) : (
            <Button
              type="button"
              size="sm"
              disabled={addingId === person.id}
              onClick={() => addPerson(person)}
            >
              {addingId === person.id ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Add this to chat
            </Button>
          )}
        </div>
      </li>
    );
  }

  return (
    <div className="grid min-h-[70vh] gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
      <aside className={cn("space-y-5", active ? "hidden lg:block" : "block")}>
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
      </aside>

      <section
        className={cn(
          "min-h-[70vh] flex-col overflow-hidden rounded-3xl border border-neutral-200 bg-white",
          active ? "flex" : "hidden lg:flex"
        )}
      >
        {active ? (
          <>
            <div className="flex items-center gap-3 border-b border-neutral-100 px-4 py-3">
              <button
                type="button"
                className="text-sm font-semibold text-[#7b1e3a] lg:hidden"
                onClick={() => setActiveId(null)}
              >
                Back
              </button>
              <div>
                <p className="font-semibold text-neutral-900">{active.otherName}</p>
                <p className="text-xs text-neutral-500">This chat is only for the two of you</p>
              </div>
            </div>
            <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto bg-[#faf8f9] px-4 py-4">
              {messages.length === 0 ? (
                <p className="py-10 text-center text-sm text-neutral-500">
                  This space is open. Send the first message to {active.otherName}.
                </p>
              ) : (
                messages.map((message) => {
                  const mine = message.sender_id === meId;
                  return (
                    <div key={message.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                      <div
                        className={cn(
                          "max-w-[80%] rounded-2xl px-3 py-2 text-sm",
                          mine ? "bg-[#7b1e3a] text-white" : "border border-neutral-200 bg-white text-neutral-800"
                        )}
                      >
                        <p className="whitespace-pre-wrap break-words">{message.body}</p>
                        <RelativeTime
                          iso={message.created_at}
                          className={cn("mt-1 block text-[11px]", mine ? "text-rose-100" : "text-neutral-400")}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <form onSubmit={sendMessage} className="flex gap-2 border-t border-neutral-100 p-3">
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={2000}
                placeholder={`Message ${active.otherName}`}
                className="min-w-0 flex-1 rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-[#7b1e3a]"
              />
              <Button type="submit" disabled={sending || !draft.trim()}>
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Send
              </Button>
            </form>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <MessageCircle className="mb-3 h-8 w-8 text-[#7b1e3a]" />
            <h2 className="text-lg font-semibold text-neutral-900">No chat open</h2>
            <p className="mt-2 max-w-sm text-sm text-neutral-500">
              Add a team member, then click their name. The space where the two of you chat opens here.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
