export const RATING_NOTE_PREFIX = "RATING|";

export function clampStarRating(value: number) {
  const stepped = Math.round(value * 10) / 10;
  if (stepped < 1) return 1;
  if (stepped > 5) return 5;
  return stepped;
}

export function formatStarRating(value: number) {
  return clampStarRating(value).toFixed(1);
}

export function starSummary(rating: number) {
  return `received ${formatStarRating(rating)} stars`;
}

export function ratingFromSummary(summary: string | null | undefined) {
  const match = (summary ?? "").match(/received\s+(\d(?:\.\d)?)\s+stars/i);
  if (!match) return null;
  return clampStarRating(Number(match[1]));
}

export function encodeStarNote(rating: number, note: string) {
  const clean = note.replace(/^RATING\|\d(?:\.\d)?\|?/, "").trim();
  const score = formatStarRating(rating);
  return clean ? `${RATING_NOTE_PREFIX}${score}|${clean}` : `${RATING_NOTE_PREFIX}${score}`;
}

export function visibleStarNote(note: string | null | undefined) {
  if (!note) return "";
  return note.replace(/^RATING\|\d(?:\.\d)?\|?/, "").trim();
}

export function readStarRating(row: {
  star_rating?: number | string | null;
  note?: string | null;
}) {
  if (row.star_rating != null && row.star_rating !== "" && !Number.isNaN(Number(row.star_rating))) {
    return clampStarRating(Number(row.star_rating));
  }
  const match = (row.note ?? "").match(/^RATING\|(\d(?:\.\d)?)/);
  if (!match) return null;
  return clampStarRating(Number(match[1]));
}

/** Older rows were saved as 5-star evidence before a score was stored. */
export function displayStarRating(row: {
  star_rating?: number | string | null;
  note?: string | null;
}) {
  return readStarRating(row) ?? 5;
}

export function countsAsFiveStar(row: {
  star_rating?: number | string | null;
  note?: string | null;
}) {
  const rating = readStarRating(row);
  return rating == null || rating >= 5;
}

export function starFillPercent(rating: number | null, index: number) {
  if (rating == null || rating <= 0) return 0;
  const value = clampStarRating(rating);
  const whole = Math.floor(value);
  if (index <= whole) return 100;
  if (index === whole + 1) return Math.round((value - whole) * 100);
  return 0;
}

/** The bar is the point after the whole stars. A full 5 fills the bar. */
export function starPointPercent(rating: number | null) {
  if (rating == null || rating <= 0) return 0;
  const value = clampStarRating(rating);
  if (value >= 5) return 100;
  return Math.round((value - Math.floor(value)) * 100);
}
