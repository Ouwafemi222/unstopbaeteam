import { NextResponse } from "next/server";
import { getUserScope } from "@/lib/auth/scope";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isSellerLevel } from "@/lib/accounts/seller-level";
import { ensureLevelAccount } from "@/lib/accounts/ensure-level-account";

const KINDS = ["completed", "cancelled", "review"] as const;

function asCount(value: unknown) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0 || number > 100000) return null;
  return number;
}

export async function POST(request: Request) {
  const scope = await getUserScope();
  if (!scope?.user) {
    return NextResponse.json({ error: "Sign in to record a level account." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  let accountId = typeof body?.accountId === "string" ? body.accountId : "";
  const yearMonth = typeof body?.yearMonth === "string" ? body.yearMonth : "";
  const accountName = typeof body?.accountName === "string" ? body.accountName.trim() : "";
  const sellerLevel = body?.sellerLevel;
  const ordersCompleted = asCount(body?.ordersCompleted);
  const ordersCancelled = asCount(body?.ordersCancelled);
  const reviewCount = asCount(body?.reviewCount);
  const evidence = (body?.evidence ?? {}) as Record<string, unknown>;
  const link = typeof body?.link === "string" ? body.link : "";
  const memberId = typeof body?.memberId === "string" ? body.memberId : null;

  if (!/^\d{4}-\d{2}$/.test(yearMonth) || !accountName) {
    return NextResponse.json({ error: "Choose the account, the month, and the name." }, { status: 400 });
  }
  if (!isSellerLevel(sellerLevel) || ordersCompleted == null || ordersCancelled == null || reviewCount == null) {
    return NextResponse.json({ error: "Enter the level, completed orders, cancelled orders, and reviews." }, { status: 400 });
  }

  if (!accountId && link) {
    const ensured = await ensureLevelAccount({ scope, link, memberId });
    if (!ensured.account) {
      return NextResponse.json({ error: ensured.error || "Could not add that account." }, { status: ensured.status ?? 400 });
    }
    accountId = ensured.account.id;
  }

  if (!accountId) {
    return NextResponse.json({ error: "Choose the account, the month, and the name." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: account } = await supabase
    .from("fiverr_accounts")
    .select("id, team_member_id, status")
    .eq("id", accountId)
    .maybeSingle();

  if (!account || account.status === "reserved") {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  const owns = scope.teamMember?.id === account.team_member_id;
  const canSeeAll = scope.roleSlugs.includes("super_admin");
  if (!owns && !canSeeAll) {
    return NextResponse.json({ error: "You can only record accounts you opened." }, { status: 403 });
  }

  const admin = createAdminClient();
  const db = admin ?? supabase;
  const { data: record, error } = await db
    .from("account_month_records")
    .upsert(
      {
        fiverr_account_id: account.id,
        team_member_id: account.team_member_id,
        year_month: yearMonth,
        account_name: accountName,
        seller_level: sellerLevel,
        orders_completed: ordersCompleted,
        orders_cancelled: ordersCancelled,
        review_count: reviewCount,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "fiverr_account_id,year_month" }
    )
    .select("id")
    .single();

  if (error || !record) {
    const missing = (error?.message || "").toLowerCase().includes("account_month_records");
    return NextResponse.json(
      { error: missing ? "Run the level account SQL in Supabase, then save again." : error?.message || "Could not save this month." },
      { status: 500 }
    );
  }

  const prefix = `level-accounts/${account.team_member_id}/${account.id}/`;
  const rows: { record_id: string; kind: string; storage_path: string }[] = [];
  for (const kind of KINDS) {
    const paths = Array.isArray(evidence[kind]) ? evidence[kind] : [];
    for (const path of paths) {
      if (typeof path !== "string" || !path.startsWith(prefix)) continue;
      rows.push({ record_id: record.id, kind, storage_path: path });
    }
  }

  if (rows.length > 0) {
    const { error: evidenceError } = await db.from("account_month_evidence").insert(rows);
    if (evidenceError) {
      return NextResponse.json({ error: evidenceError.message }, { status: 500 });
    }
  }

  await db.from("fiverr_accounts").update({ seller_level: sellerLevel }).eq("id", account.id);

  return NextResponse.json({ ok: true, recordId: record.id });
}
