"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const listeners = new Set<(ids: Set<string>) => void>();
const seenListeners = new Set<(seen: Record<string, string>) => void>();
let onlineIds = new Set<string>();
let lastSeen: Record<string, string> = {};

function publish(ids: Set<string>) {
  onlineIds = ids;
  listeners.forEach((listener) => listener(ids));
}

function latestAt(metas: unknown) {
  const list = Array.isArray(metas) ? metas : [metas];
  const times = list
    .map((item) => {
      if (!item || typeof item !== "object" || !("at" in item)) return "";
      return typeof item.at === "string" ? item.at : "";
    })
    .filter(Boolean);
  return times.sort().at(-1) ?? null;
}

export function rememberSeen(id: string, at: string) {
  const previous = lastSeen[id];
  if (previous && new Date(previous).getTime() >= new Date(at).getTime()) return;
  lastSeen = { ...lastSeen, [id]: at };
  seenListeners.forEach((listener) => listener(lastSeen));
}

export function useOnlineMembers() {
  const [ids, setIds] = useState<Set<string>>(() => new Set(onlineIds));

  useEffect(() => {
    const listener = (next: Set<string>) => setIds(new Set(next));
    listeners.add(listener);
    listener(onlineIds);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return ids;
}

export function useLastSeen() {
  const [seen, setSeen] = useState<Record<string, string>>(lastSeen);

  useEffect(() => {
    const listener = (next: Record<string, string>) => setSeen(next);
    seenListeners.add(listener);
    listener(lastSeen);
    return () => {
      seenListeners.delete(listener);
    };
  }, []);

  return seen;
}

/** Realtime presence for whoever is in the app right now. */
export function TeamPresenceBeacon({ memberId }: { memberId: string }) {
  const supabase = createClient();

  useEffect(() => {
    const channel = supabase.channel("team-online", {
      config: { presence: { key: memberId } },
    });

    const sync = () => {
      const state = channel.presenceState() as Record<string, { at?: string }[]>;
      const ids = new Set<string>();
      for (const [id, metas] of Object.entries(state)) {
        ids.add(id);
        const at = latestAt(metas);
        if (at) rememberSeen(id, at);
      }
      publish(ids);
    };

    channel.on("presence", { event: "sync" }, sync);

    const beat = () => {
      void channel.track({ at: new Date().toISOString() });
      void fetch("/api/team-chat/seen", { method: "POST" }).catch(() => {});
    };

    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") beat();
    });
    const timer = setInterval(beat, 30_000);

    return () => {
      clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [memberId, supabase]);

  return null;
}

export function OnlineDot() {
  return (
    <span
      className="inline-block h-3 w-3 shrink-0 rounded-full bg-[#16a34a] shadow-[0_0_0_2px_#ffffff,0_0_0_3.5px_#15803d]"
      title="Online now"
      aria-label="Online now"
    />
  );
}
