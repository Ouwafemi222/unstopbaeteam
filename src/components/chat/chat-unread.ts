"use client";

import { useEffect, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { announceMessage } from "@/components/chat/chat-alert";

type Counts = Record<string, number>;

const listeners = new Set<(counts: Counts) => void>();
let counts: Counts = {};
let boundMember: string | null = null;
let users = 0;
let channel: RealtimeChannel | null = null;
let poll: ReturnType<typeof setInterval> | null = null;
let readHandler: (() => void) | null = null;

function sameCounts(left: Counts, right: Counts) {
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  if (leftKeys.length !== rightKeys.length) return false;
  return leftKeys.every((key) => left[key] === right[key]);
}

function publish(next: Counts) {
  if (sameCounts(counts, next)) return;
  counts = next;
  listeners.forEach((listener) => listener(next));
}

async function refresh(meId: string) {
  const supabase = createClient();
  const [{ data: reads, error: readError }, { data: messages, error: messageError }] = await Promise.all([
    supabase.from("team_chat_reads").select("chat_id, last_read_at").eq("member_id", meId),
    supabase
      .from("team_chat_messages")
      .select("chat_id, sender_id, created_at")
      .neq("sender_id", meId)
      .order("created_at", { ascending: false })
      .limit(400),
  ]);
  if (readError || messageError || boundMember !== meId) return;

  const seenAt = new Map(
    (reads ?? []).map((row) => [row.chat_id as string, new Date(row.last_read_at as string).getTime()])
  );
  const next: Counts = {};
  for (const message of messages ?? []) {
    const chatId = message.chat_id as string;
    const sentAt = new Date(message.created_at as string).getTime();
    if (sentAt > (seenAt.get(chatId) ?? 0)) {
      next[chatId] = (next[chatId] ?? 0) + 1;
    }
  }
  publish(next);
}

function stop() {
  if (poll) clearInterval(poll);
  poll = null;
  if (readHandler) window.removeEventListener("team-chat-read", readHandler);
  readHandler = null;
  const current = channel;
  channel = null;
  boundMember = null;
  if (current) void createClient().removeChannel(current);
}

function start(meId: string) {
  if (channel && boundMember === meId) return;
  if (channel) stop();
  boundMember = meId;
  const supabase = createClient();
  const topic = `chat-unread-${meId}`;
  // A second .on() on a channel that is already joining throws and Next.js
  // replaces the page with "This page couldn't load". If the old channel is
  // still closing, use a fresh name instead of joining it again.
  const stuck = supabase.getChannels().some((item) => item.topic === `realtime:${topic}`);
  const name = stuck ? `${topic}-${Math.random().toString(36).slice(2, 8)}` : topic;
  try {
    channel = supabase
      .channel(name)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "team_chat_messages" },
        (payload) => {
          const row = payload.new as { sender_id?: string; body?: string };
          if (row?.sender_id && row.sender_id !== meId && typeof row.body === "string") {
            announceMessage(row.body);
          }
          void refresh(meId);
        }
      )
      .subscribe();
  } catch (error) {
    console.error(error);
    channel = null;
  }
  readHandler = () => {
    void refresh(meId);
  };
  window.addEventListener("team-chat-read", readHandler);
  poll = setInterval(() => {
    void refresh(meId);
  }, 20_000);
  void refresh(meId);
}

export function useChatUnread(meId: string | null | undefined) {
  const [local, setLocal] = useState<Counts>(counts);

  useEffect(() => {
    const listener = (next: Counts) => setLocal(next);
    listeners.add(listener);
    listener(counts);

    if (!meId) {
      return () => {
        listeners.delete(listener);
      };
    }

    users += 1;
    if (users === 1) start(meId);

    return () => {
      listeners.delete(listener);
      users -= 1;
      if (users <= 0) {
        users = 0;
        stop();
      }
    };
  }, [meId]);

  const total = Object.values(local).reduce((sum, count) => sum + count, 0);
  return { counts: local, total };
}
