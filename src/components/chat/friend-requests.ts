"use client";

import { useEffect, useState } from "react";

export type FriendCard = { id: string; memberId: string; name: string };

const listeners = new Set<() => void>();
let incoming: FriendCard[] = [];
let outgoing: FriendCard[] = [];
let users = 0;
let poll: ReturnType<typeof setInterval> | null = null;

function emit() {
  listeners.forEach((listener) => listener());
}

async function refresh() {
  const response = await fetch("/api/team-chat/friends", { cache: "no-store" });
  const body = (await response.json().catch(() => ({}))) as {
    incoming?: FriendCard[];
    outgoing?: FriendCard[];
  };
  if (!response.ok) return;
  incoming = body.incoming ?? [];
  outgoing = body.outgoing ?? [];
  emit();
}

export function useFriendRequests(active: boolean) {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!active) return;
    const listener = () => setTick((value) => value + 1);
    listeners.add(listener);
    listener();
    users += 1;
    if (users === 1) {
      void refresh();
      poll = setInterval(() => {
        void refresh();
      }, 12_000);
    }
    return () => {
      listeners.delete(listener);
      users -= 1;
      if (users <= 0) {
        users = 0;
        if (poll) clearInterval(poll);
        poll = null;
      }
    };
  }, [active]);

  return { incoming, outgoing };
}

export function rememberOutgoing(card: FriendCard) {
  if (outgoing.some((item) => item.memberId === card.memberId)) return;
  outgoing = [...outgoing, card];
  emit();
}

export async function acceptFriendRequest(
  memberId: string
): Promise<{ chatId: string; name: string } | { error: string }> {
  const response = await fetch("/api/team-chat/friends", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "accept", memberId }),
  });
  const body = (await response.json().catch(() => ({}))) as {
    error?: string;
    chatId?: string;
    name?: string;
  };
  if (!response.ok || !body.chatId) {
    return { error: body.error || "Could not accept the request" };
  }
  incoming = incoming.filter((item) => item.memberId !== memberId);
  emit();
  return { chatId: body.chatId, name: body.name || "" };
}
