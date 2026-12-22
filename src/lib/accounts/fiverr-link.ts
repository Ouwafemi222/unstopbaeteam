const RESERVED_PATHS = new Set([
  "categories",
  "search",
  "login",
  "join",
  "inbox",
  "support",
  "cp",
  "users",
  "gigs",
  "earnings",
  "seller_dashboard",
  "manage_gigs",
]);

export function usernameFromFiverrLink(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;

  const bare = text.replace(/^@/, "");
  if (/^[A-Za-z0-9_]{2,40}$/.test(bare) && !bare.includes(".")) {
    return bare.toLowerCase();
  }

  try {
    const url = new URL(text.startsWith("http") ? text : `https://${text}`);
    if (!/(^|\.)fiverr\.com$/i.test(url.hostname)) return null;
    const parts = url.pathname.split("/").filter(Boolean).map((part) => decodeURIComponent(part));
    if (parts[0]?.toLowerCase() === "users" && parts[1]) {
      return cleanUsername(parts[1]);
    }
    if (parts[0] && !RESERVED_PATHS.has(parts[0].toLowerCase())) {
      return cleanUsername(parts[0]);
    }
  } catch {
    return null;
  }

  return null;
}

function cleanUsername(value: string) {
  const username = value.replace(/^@/, "").trim();
  return /^[A-Za-z0-9_]{2,40}$/.test(username) ? username.toLowerCase() : null;
}

export function fiverrProfileUrl(username: string) {
  return `https://www.fiverr.com/${encodeURIComponent(username)}`;
}
