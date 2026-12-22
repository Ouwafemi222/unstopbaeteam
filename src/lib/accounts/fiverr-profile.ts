import { isSellerLevel, type SellerLevel } from "@/lib/accounts/seller-level";
import { fiverrProfileUrl } from "@/lib/accounts/fiverr-link";

export type FiverrPublicProfile = {
  username: string;
  displayName: string | null;
  sellerLevel: SellerLevel | null;
  reviewCount: number | null;
  rating: string | null;
  countryName: string | null;
  oneLiner: string | null;
  memberSince: string | null;
  profileUrl: string;
  lookupOk: boolean;
};

const MONTHS: Record<string, string> = {
  january: "01",
  february: "02",
  march: "03",
  april: "04",
  may: "05",
  june: "06",
  july: "07",
  august: "08",
  september: "09",
  october: "10",
  november: "11",
  december: "12",
};

export function sellerLevelFromFiverr(value: string | null | undefined): SellerLevel | null {
  if (!value) return null;
  const text = value.toLowerCase().replace(/[_-]+/g, " ");
  if (text.includes("top rated") || text.includes("trs")) return "top_rated";
  if (text.includes("level 2") || text.includes("level two") || text.includes("level two seller")) return "level_2";
  if (text.includes("level 1") || text.includes("level one") || text.includes("level one seller")) return "level_1";
  if (text.includes("new seller") || text.includes("no level")) return "new_seller";
  return isSellerLevel(value) ? value : null;
}

export function parseFiverrProfileHtml(username: string, html: string): FiverrPublicProfile {
  const decoded = html.replace(/\\u002F/g, "/").replace(/&amp;/g, "&");
  const title = match(decoded, /<title>([^<]+)<\/title>/i);
  const displayName =
    match(decoded, /"displayName"\s*:\s*"([^"]+)"/) ||
    match(decoded, /"sellerName"\s*:\s*"([^"]+)"/) ||
    (title ? title.split("|")[0]?.split("-")[0]?.trim() || null : null);

  const sellerLevel =
    sellerLevelFromFiverr(match(decoded, /"sellerLevel"\s*:\s*"([^"]+)"/)) ||
    sellerLevelFromFiverr(match(decoded, /"level"\s*:\s*"([^"]+)"/)) ||
    sellerLevelFromFiverr(match(decoded, /\b(Top Rated Seller|Top Rated|Level 2|Level 1|New Seller)\b/i));

  const reviewRaw =
    match(decoded, /"ratingCount"\s*:\s*(\d+)/) ||
    match(decoded, /"reviewsCount"\s*:\s*(\d+)/) ||
    match(decoded, /(\d[\d,]*)\s+Reviews/i);
  const reviewCount = reviewRaw ? Number(reviewRaw.replace(/,/g, "")) : null;

  const rating = match(decoded, /"rating"\s*:\s*"?(5(?:\.\d)?|[0-4](?:\.\d)?)"?/) || match(decoded, /\b([0-5]\.\d)\s*\(/);
  const countryName =
    match(decoded, /"country"\s*:\s*"([^"]+)"/) ||
    match(decoded, /"countryName"\s*:\s*"([^"]+)"/) ||
    (/\bNigeria\b/.test(decoded) ? "Nigeria" : null);
  const oneLiner =
    match(decoded, /"oneLiner"\s*:\s*"([^"]+)"/) ||
    match(decoded, /"headline"\s*:\s*"([^"]+)"/) ||
    (title?.includes("|") ? title.split("|")[0]?.replace(/^[^-]+-\s*/, "").trim() || null : null);

  const since = decoded.match(/From:\s*([A-Za-z]+)\s+(\d{4})/i) || decoded.match(/"memberSince"\s*:\s*"([^"]+)"/);
  let memberSince: string | null = null;
  if (since?.[1] && since[2] && MONTHS[since[1].toLowerCase()]) {
    memberSince = `${since[2]}-${MONTHS[since[1].toLowerCase()]}-01`;
  } else if (since?.[1] && /^\d{4}-\d{2}/.test(since[1])) {
    memberSince = `${since[1].slice(0, 7)}-01`;
  }

  return {
    username,
    displayName: displayName && displayName.toLowerCase() !== "fiverr" ? displayName : null,
    sellerLevel,
    reviewCount: Number.isFinite(reviewCount) ? reviewCount : null,
    rating,
    countryName,
    oneLiner,
    memberSince,
    profileUrl: fiverrProfileUrl(username),
    lookupOk: Boolean(sellerLevel || displayName || reviewCount != null),
  };
}

export async function fetchFiverrPublicProfile(username: string): Promise<FiverrPublicProfile> {
  const empty: FiverrPublicProfile = {
    username,
    displayName: null,
    sellerLevel: null,
    reviewCount: null,
    rating: null,
    countryName: null,
    oneLiner: null,
    memberSince: null,
    profileUrl: fiverrProfileUrl(username),
    lookupOk: false,
  };

  try {
    const response = await fetch(fiverrProfileUrl(username), {
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      },
      cache: "no-store",
      redirect: "follow",
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) return empty;
    const html = await response.text();
    if (!html || html.length < 200) return empty;
    if (/needs a human touch|px-captcha|challenge-page/i.test(html)) return empty;
    return parseFiverrProfileHtml(username, html);
  } catch {
    return empty;
  }
}

function match(text: string, pattern: RegExp) {
  return text.match(pattern)?.[1]?.trim() || null;
}
