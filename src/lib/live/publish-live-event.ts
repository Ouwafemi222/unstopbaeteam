export type LiveEventKind = "message" | "account" | "order" | "five_star";

export type PublishedLiveEvent = {
  id: string;
  kind: LiveEventKind;
  actor_name: string;
  summary: string;
  href: string | null;
  team_member_id: string | null;
  created_by: string | null;
  created_at: string;
};

/**
 * Publish a team activity event for the live pulse, pop-ups, and celebrations.
 * Safe to call from client components after a successful create.
 */
export function publishLiveEvent(payload: {
  kind: LiveEventKind;
  actorName: string;
  summary: string;
  href?: string | null;
  teamMemberId?: string | null;
}) {
  void fetch("/api/live-events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
    .then(async (response) => {
      const body = (await response.json().catch(() => null)) as {
        published?: boolean;
        event?: PublishedLiveEvent;
      } | null;
      if (!response.ok || !body?.published || !body.event) return;
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("team-live-event", { detail: body.event }));
      }
    })
    .catch(() => {
      /* non-blocking */
    });
}
