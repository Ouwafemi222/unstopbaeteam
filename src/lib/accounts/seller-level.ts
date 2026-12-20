export const SELLER_LEVELS = [
  { value: "new_seller", label: "New seller" },
  { value: "level_1", label: "Level 1" },
  { value: "level_2", label: "Level 2" },
  { value: "top_rated", label: "Top Rated" },
] as const;

export type SellerLevel = (typeof SELLER_LEVELS)[number]["value"];

export function isSellerLevel(value: unknown): value is SellerLevel {
  return SELLER_LEVELS.some((item) => item.value === value);
}

export function sellerLevelLabel(value: string | null | undefined) {
  return SELLER_LEVELS.find((item) => item.value === value)?.label ?? "Not recorded";
}

export function missingSellerLevelColumn(message: string | undefined) {
  return Boolean(message && message.toLowerCase().includes("seller_level"));
}
