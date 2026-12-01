export function isFiveStarLiveEvent(event: { kind: string; summary?: string | null }) {
  if (event.kind === "five_star") return true;
  return /^received \d(?:\.\d)? stars$/i.test((event.summary ?? "").trim());
}
