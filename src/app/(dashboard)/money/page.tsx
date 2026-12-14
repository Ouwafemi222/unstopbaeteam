import Link from "next/link";
import { redirect } from "next/navigation";
import { Banknote, Users, TrendingUp, Percent, Globe2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getUserScope } from "@/lib/auth/scope";
import { isSuperAdmin } from "@/lib/auth/permissions";
import { currentYearMonth, formatYearMonthLabel } from "@/lib/utils/dates";
import { convertWithGbpBaseRates, formatMoney } from "@/lib/money/earnings";
import { MoneyMonthPicker } from "@/components/admin/money-month-picker";
import {
  MoneyMadeTable,
  type MoneyMemberRow,
} from "@/components/admin/money-made-table";
import type { ExchangeRates } from "@/app/api/currency/rates/route";

interface Props {
  searchParams: Promise<{ month?: string }>;
}

async function fetchRates(): Promise<ExchangeRates | null> {
  const key = process.env.EXCHANGE_RATE_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch(`https://v6.exchangerate-api.com/v6/${key}/latest/GBP`, {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (json.result !== "success") return null;
    return {
      base: "GBP",
      rates: {
        NGN: json.conversion_rates.NGN,
        USD: json.conversion_rates.USD,
        EUR: json.conversion_rates.EUR,
        GBP: 1,
      },
      fetched_at: new Date().toISOString(),
      next_update: json.time_next_update_utc,
    };
  } catch {
    return null;
  }
}

function monthEnd(yearMonth: string) {
  const [year, month] = yearMonth.split("-").map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${yearMonth}-${String(last).padStart(2, "0")}`;
}

type OrderMoney = {
  id: string;
  team_member_id: string;
  received_date: string;
  order_amount: number | null;
  currency: string | null;
  payment_source: string | null;
  fee_amount: number | null;
  gross_amount: number | null;
  gig_name: string | null;
};

function asUsd(amount: number, currency: string, rates: Record<string, number> | null) {
  const value = Number(amount) || 0;
  if (value <= 0) return 0;
  const code = (currency || "USD").toUpperCase();
  if (code === "USD") return value;
  if (!rates) return 0;
  const usd = convertWithGbpBaseRates(value, code, "USD", rates);
  return Number.isFinite(usd) ? usd : 0;
}

export default async function MoneyMadePage({ searchParams }: Props) {
  const scope = await getUserScope();
  if (!scope) redirect("/login");

  const superAdmin = await isSuperAdmin();
  if (!superAdmin && !scope.permissions.some((p) => p.includes("super"))) {
    redirect("/dashboard");
  }

  const params = await searchParams;
  const monthParam = params.month;
  const yearMonth =
    monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : currentYearMonth();

  const supabase = await createClient();
  const ratesPayload = await fetchRates();
  const rates = ratesPayload?.rates ?? null;

  const [{ data: members }, { data: orderRows }] = await Promise.all([
    supabase
      .from("team_members")
      .select("id, full_name, preferred_name, status, user_id")
      .is("access_removed_at", null)
      .order("full_name"),
    supabase
      .from("orders_received")
      .select(
        "id, team_member_id, received_date, order_amount, currency, payment_source, fee_amount, gross_amount, gig_name"
      )
      .gte("received_date", `${yearMonth}-01`)
      .lte("received_date", monthEnd(yearMonth))
      .order("received_date", { ascending: false }),
  ]);

  const orders = (orderRows ?? []) as OrderMoney[];
  const byMember = new Map<string, OrderMoney[]>();
  for (const order of orders) {
    const list = byMember.get(order.team_member_id) ?? [];
    list.push(order);
    byMember.set(order.team_member_id, list);
  }

  const { data: actualRows } = await supabase
    .from("member_month_actuals")
    .select("team_member_id, fiverr_net, outside_income")
    .eq("year_month", yearMonth);
  const actualByMember = new Map<string, { fiverr: number; outside: number }>();
  for (const row of actualRows ?? []) {
    actualByMember.set(row.team_member_id, {
      fiverr: Number(row.fiverr_net) || 0,
      outside: Number(row.outside_income) || 0,
    });
  }

  const myMemberId = scope.teamMember?.id ?? null;

  const rows: MoneyMemberRow[] = (members ?? []).map((m) => {
    const mine = (byMember.get(m.id) ?? []).filter((order) => Number(order.order_amount) > 0);
    let netUsd = 0;
    let fees = 0;
    let fiverrNet = 0;
    let outsideUsd = 0;
    let gross = 0;

    for (const order of mine) {
      const currency = order.currency || "USD";
      const usd = asUsd(Number(order.order_amount), currency, rates);
      netUsd += usd;
      fees += asUsd(Number(order.fee_amount) || 0, currency, rates);
      gross += asUsd(Number(order.gross_amount ?? order.order_amount) || 0, currency, rates);
      if (order.payment_source === "outside") outsideUsd += usd;
      else fiverrNet += usd;
    }

    const actual = actualByMember.get(m.id);
    const recordEntries = [];
    if (actual && actual.fiverr > 0) {
      fiverrNet += actual.fiverr;
      netUsd += actual.fiverr;
      gross += actual.fiverr;
      recordEntries.push({
        id: `${m.id}-fiverr-record`,
        receivedDate: `${yearMonth}-01`,
        amount: actual.fiverr,
        currency: "USD",
        paymentSource: "fiverr",
        feeAmount: 0,
        gigName: "Monthly record",
      });
    }
    if (actual && actual.outside > 0) {
      outsideUsd += actual.outside;
      netUsd += actual.outside;
      gross += actual.outside;
      recordEntries.push({
        id: `${m.id}-outside-record`,
        receivedDate: `${yearMonth}-01`,
        amount: actual.outside,
        currency: "USD",
        paymentSource: "outside",
        feeAmount: 0,
        gigName: "Monthly record",
      });
    }

    return {
      memberId: m.id,
      fullName: m.full_name,
      preferredName: m.preferred_name,
      isYou: myMemberId === m.id,
      netNgn: netUsd,
      grossUsdLike: gross,
      fees,
      fiverrNet,
      outsideNgn: outsideUsd,
      weeksWithMoney: mine.length,
      entries: [
        ...recordEntries,
        ...mine.map((order) => ({
          id: order.id,
          receivedDate: order.received_date,
          amount: Number(order.order_amount),
          currency: order.currency || "USD",
          paymentSource: order.payment_source,
          feeAmount: Number(order.fee_amount ?? 0),
          gigName: order.gig_name,
        })),
      ],
    };
  });

  rows.sort((a, b) => {
    if (a.isYou && !b.isYou && a.netNgn === 0 && b.netNgn === 0) return -1;
    if (b.isYou && !a.isYou && a.netNgn === 0 && b.netNgn === 0) return 1;
    if (a.netNgn !== b.netNgn) return b.netNgn - a.netNgn;
    return a.fullName.localeCompare(b.fullName);
  });

  const teamTotalNgn = rows.reduce((s, r) => s + r.netNgn, 0);
  const teamFees = rows.reduce((s, r) => s + r.fees, 0);
  const teamOutside = rows.reduce((s, r) => s + r.outsideNgn, 0);
  const earners = rows.filter((r) => r.netNgn > 0).length;
  const youRow = rows.find((r) => r.isYou);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 flex items-center gap-2">
            <Banknote className="h-6 w-6 text-brand-green" />
            Money Made
          </h1>
          <p className="text-neutral-500 mt-1 max-w-2xl">
            Net earnings for every team member in{" "}
            <span className="font-medium text-neutral-700">
              {formatYearMonthLabel(yearMonth)}
            </span>
            , including you. Amounts follow the date on each order record and are shown in dollars. Fiverr amounts are after the automatic service fee. Outside payments are converted to dollars.
          </p>
        </div>
        <MoneyMonthPicker value={yearMonth} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          icon={<TrendingUp className="h-4 w-4 text-emerald-600" />}
          iconBg="bg-emerald-100"
          label="Team total"
          value={formatMoney(teamTotalNgn)}
        />
        <SummaryCard
          icon={<Users className="h-4 w-4 text-sky-600" />}
          iconBg="bg-sky-100"
          label="Members who earned"
          value={String(earners)}
        />
        <SummaryCard
          icon={<Percent className="h-4 w-4 text-red-600" />}
          iconBg="bg-red-100"
          label="Fiverr fees removed"
          value={formatMoney(teamFees)}
        />
        <SummaryCard
          icon={<Globe2 className="h-4 w-4 text-violet-600" />}
          iconBg="bg-violet-100"
          label="Outside payments"
          value={formatMoney(teamOutside)}
        />
      </div>

      {youRow ? (
        <div className="rounded-xl border border-brand-orange/30 bg-gradient-to-r from-brand-orange/10 to-white px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-orange">
              Your earnings this month
            </p>
            <p className="text-2xl font-extrabold text-neutral-900 mt-0.5 tabular-nums">
              {formatMoney(youRow.netNgn)}
            </p>
            <p className="text-xs text-neutral-500 mt-1">
              {youRow.preferredName || youRow.fullName}
              {youRow.fees > 0 ? ` · fees removed ${formatMoney(youRow.fees)}` : ""}
            </p>
          </div>
          <Link
            href={`/team-members/${youRow.memberId}`}
            className="text-sm font-medium text-brand-green hover:underline"
          >
            View your profile →
          </Link>
        </div>
      ) : (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Your login is not linked to a team member profile, so you won&apos;t appear in
          this list. Link your user to a team member to include yourself.
        </div>
      )}

      <MoneyMadeTable rows={rows} />
    </div>
  );
}

function SummaryCard({
  icon,
  iconBg,
  label,
  value,
}: {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-neutral-100 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">{label}</p>
          <p className="text-xl font-extrabold text-neutral-900 mt-1 tabular-nums">{value}</p>
        </div>
        <div className={`h-9 w-9 rounded-lg ${iconBg} flex items-center justify-center`}>{icon}</div>
      </div>
    </div>
  );
}
