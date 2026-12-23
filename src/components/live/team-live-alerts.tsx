"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { isFiveStarLiveEvent } from "@/lib/live/five-star-event";
import { memberIdIsRemoved } from "@/lib/members/visibility";
import { OrderGiftBroadcast } from "@/components/orders/order-celebration";
import type { TeamLiveEvent } from "@/types/database";

function toastFor(event: TeamLiveEvent) {
  if (event.kind === "order") return `${event.actor_name} got an order`;
  if (isFiveStarLiveEvent(event)) return `${event.actor_name} ${event.summary}`;
  if (event.kind === "account") return `${event.actor_name} ${event.summary}`;
  return `${event.actor_name} ${event.summary}`;
}

/** Site-wide listener so messages, orders, accounts, and stars still notify off the dashboard. */
export function TeamLiveAlerts() {
  const seen = useRef(new Set<string>());
  const primed = useRef(false);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    async function announce(event: TeamLiveEvent, fromLive: boolean) {
      if (!event?.id || seen.current.has(event.id)) return;
      seen.current.add(event.id);
      if (!fromLive || !primed.current) return;
      if (await memberIdIsRemoved(supabase, event.team_member_id)) return;
      toast(toastFor(event), {
        description: "Team activity",
        duration: 8000,
        action: event.href
          ? {
              label: "View",
              onClick: () => {
                window.location.href = event.href as string;
              },
            }
          : undefined,
      });
    }

    async function pull(fromLive: boolean) {
      try {
        const response = await fetch("/api/live-events", { cache: "no-store" });
        if (response.ok) {
          const body = (await response.json().catch(() => null)) as { events?: TeamLiveEvent[] } | null;
          if (cancelled) return;
          for (const event of body?.events ?? []) {
            await announce(event, fromLive);
          }
        }
      } finally {
        if (!cancelled) primed.current = true;
      }
    }

    void pull(false);

    const channel = supabase
      .channel("team-live-alerts")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "team_live_events" },
        (payload) => {
          void announce(payload.new as TeamLiveEvent, true);
        }
      )
      .subscribe();

    function onLocal(raw: Event) {
      const event = (raw as CustomEvent<TeamLiveEvent>).detail;
      if (event) void announce(event, true);
    }
    window.addEventListener("team-live-event", onLocal);

    const interval = setInterval(() => {
      void pull(true);
    }, 8000);

    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener("team-live-event", onLocal);
      void supabase.removeChannel(channel);
    };
  }, []);

  return <OrderGiftBroadcast />;
}
