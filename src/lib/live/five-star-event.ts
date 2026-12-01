export const FIVE_STAR_SUMMARY = "received 5 stars";

export function isFiveStarLiveEvent(event: { kind: string; summary?: string | null }) {
  if (event.kind === "five_star") return true;
  return (event.summary ?? "").trim() === FIVE_STAR_SUMMARY;
}
