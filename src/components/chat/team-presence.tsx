"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const listeners = new Set<(ids: Set<string>) => void>();
let onlineIds = new Set<string>();

function publish(ids: Set<string>) {
  onlineIds = ids;
  listeners.forEach((listener) => listener(ids));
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

/** Realtime presence for whoever is in the app right now. */
export function TeamPresenceBeacon({ memberId }: { memberId: string }) {
  const supabase = createClient();

  useEffect(() => {
    const channel = supabase.channel("team-online", {
      config: { presence: { key: memberId } },
    });

    channel.on("presence", { event: "sync" }, () => {
      publish(new Set(Object.keys(channel.presenceState())));
    });

    channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await channel.track({ at: new Date().toISOString() });
      }
    });

    return () => {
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
