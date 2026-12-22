import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getUserScope } from "@/lib/auth/scope";
import { currentYearMonth } from "@/lib/utils/dates";
import { getMemberImageUrl } from "@/lib/storage/member-uploads";
import {
  LevelAccountDesk,
  type LevelAccountOption,
  type LevelMemberOption,
  type LevelMonthRecord,
} from "@/components/accounts/level-account-desk";

function recentMonths(current: string) {
  const [year, month] = current.split("-").map(Number);
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - index, 1));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

export default async function LevelAccountsPage() {
  const scope = await getUserScope();
  if (!scope) redirect("/login");

  const supabase = await createClient();
  const showTeam = scope.roleSlugs.includes("super_admin");
  const accountSelect = "id, username, display_name, team_member_id, seller_level, team_member:team_members(full_name)";
  let accountsQuery = supabase
    .from("fiverr_accounts")
    .select(accountSelect)
    .is("archived_at", null)
    .neq("status", "reserved")
    .order("username");
  if (!showTeam) {
    if (!scope.teamMember) redirect("/dashboard");
    accountsQuery = accountsQuery.eq("team_member_id", scope.teamMember.id);
  }

  let { data: accountRows, error: accountError } = await accountsQuery;
  if (accountError?.message.toLowerCase().includes("seller_level")) {
    let fallback = supabase
      .from("fiverr_accounts")
      .select("id, username, display_name, team_member_id, team_member:team_members(full_name)")
      .is("archived_at", null)
      .neq("status", "reserved")
      .order("username");
    if (!showTeam && scope.teamMember) fallback = fallback.eq("team_member_id", scope.teamMember.id);
    const retry = await fallback;
    accountRows = (retry.data ?? []).map((row) => ({ ...row, seller_level: "new_seller" }));
  }
  const accounts: LevelAccountOption[] = (accountRows ?? []).map((row) => {
    const member = row.team_member as { full_name?: string } | { full_name?: string }[] | null;
    const memberName = Array.isArray(member) ? member[0]?.full_name : member?.full_name;
    return {
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      memberId: row.team_member_id,
      memberName: memberName || "Team member",
      sellerLevel: ("seller_level" in row ? row.seller_level : null) ?? "new_seller",
    };
  });

  const members: LevelMemberOption[] = [];
  if (showTeam) {
    const { data: memberRows } = await supabase
      .from("team_members")
      .select("id, full_name")
      .eq("status", "active")
      .is("access_removed_at", null)
      .order("full_name");
    for (const row of memberRows ?? []) {
      members.push({ id: row.id, fullName: row.full_name });
    }
  }

  const accountIds = accounts.map((account) => account.id);
  const records: LevelMonthRecord[] = [];
  let missingTable = false;

  if (accountIds.length > 0) {
    const { data: monthRows, error } = await supabase
      .from("account_month_records")
      .select("id, fiverr_account_id, year_month, account_name, seller_level, orders_completed, orders_cancelled, review_count")
      .in("fiverr_account_id", accountIds)
      .order("year_month", { ascending: false });

    if (error) missingTable = true;

    const recordIds = (monthRows ?? []).map((row) => row.id);
    const { data: evidenceRows } = recordIds.length
      ? await supabase.from("account_month_evidence").select("id, record_id, kind, storage_path").in("record_id", recordIds)
      : { data: [] };

    const evidenceByRecord = new Map<string, LevelMonthRecord["evidence"]>();
    for (const row of evidenceRows ?? []) {
      const url = await getMemberImageUrl(supabase, row.storage_path);
      const list = evidenceByRecord.get(row.record_id) ?? [];
      list.push({
        id: row.id,
        kind: row.kind,
        url,
      });
      evidenceByRecord.set(row.record_id, list);
    }

    for (const row of monthRows ?? []) {
      records.push({
        id: row.id,
        accountId: row.fiverr_account_id,
        yearMonth: row.year_month,
        accountName: row.account_name,
        sellerLevel: row.seller_level,
        ordersCompleted: row.orders_completed,
        ordersCancelled: row.orders_cancelled,
        reviewCount: row.review_count,
        evidence: evidenceByRecord.get(row.id) ?? [],
      });
    }
  } else {
    const { error } = await supabase.from("account_month_records").select("id").limit(1);
    if (error) missingTable = true;
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-[#f0c14b]">After the account is open</p>
        <h1 className="mt-1 text-2xl font-extrabold text-[#f4f0e6]">Level account</h1>
        <p className="mt-1 max-w-2xl text-sm text-[#8ea0b8]">
          Paste a Fiverr link to add an account that is not on the website yet. Then record the month: the name, the level,
          orders completed, orders cancelled, reviews, and the pictures for each.
        </p>
      </div>
      {missingTable ? (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          Run the level account SQL in Supabase, then open this page again.
        </p>
      ) : (
        <LevelAccountDesk
          accounts={accounts}
          records={records}
          months={recentMonths(currentYearMonth())}
          showMember={showTeam}
          members={members}
          defaultMemberId={scope.teamMember?.id ?? ""}
        />
      )}
    </div>
  );
}
