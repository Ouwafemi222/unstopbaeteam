import { ACCOUNT_STATUS_LABELS } from "@/lib/utils/dates";
import { Badge } from "@/components/ui/badge";
import { sellerLevelLabel } from "@/lib/accounts/seller-level";
import type { AccountStatus } from "@/types/database";

const statusVariant: Record<AccountStatus, "success" | "warning" | "danger" | "info" | "neutral" | "default"> = {
  active: "success",
  new: "info",
  pending_setup: "warning",
  verification_pending: "warning",
  verified: "success",
  restricted: "danger",
  disabled: "danger",
  suspended: "danger",
  closed: "neutral",
  blocked: "danger",
  archived: "neutral",
  reserved: "info",
};

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  return (
    <Badge variant={statusVariant[status] ?? "neutral"}>
      {ACCOUNT_STATUS_LABELS[status] ?? status}
    </Badge>
  );
}

export function SellerLevelBadge({ level }: { level?: string | null }) {
  const variant =
    level === "top_rated" ? "success" : level === "level_2" ? "info" : level === "level_1" ? "warning" : "neutral";
  return <Badge variant={variant}>{sellerLevelLabel(level)}</Badge>;
}
