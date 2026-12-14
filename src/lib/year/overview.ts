import type { SupabaseClient } from "@supabase/supabase-js";
import { lagosYearMonth } from "@/lib/utils/dates";

export const YEAR_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export interface YearCounts {
  messages: number;
  accounts: number;
  stars: number;
  orders: number;
  emails: number;
  pages: number;
  gigs: number;
  moneyUsd: number;
}

export interface YearPerson {
  id: string;
  fullName: string;
  preferredName: string | null;
  months: YearCounts[];
  totals: YearCounts;
  accountsLive: number;
}

export interface YearOverview {
  year: number;
  months: YearCounts[];
  totals: YearCounts;
  accountsLive: number;
  people: YearPerson[];
}

function emptyCounts(): YearCounts {
  return { messages: 0, accounts: 0, stars: 0, orders: 0, emails: 0, pages: 0, gigs: 0, moneyUsd: 0 };
}

function addCounts(target: YearCounts, key: keyof YearCounts, amount = 1) {
  target[key] += amount;
}

function monthIndex(value: string | null | undefined, year: number, asTimestamp: boolean) {
  if (!value) return null;
  const stamp = asTimestamp ? lagosYearMonth(value) : value.slice(0, 7);
  if (!stamp.startsWith(`${year}-`)) return null;
  const month = Number(stamp.slice(5, 7));
  if (month < 1 || month > 12) return null;
  return month - 1;
}

async function pullPages<T>(
  load: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
) {
  const rows: T[] = [];
  const size = 1000;
  for (let start = 0; start < 20000; start += size) {
    const { data, error } = await load(start, start + size - 1);
    if (error || !data?.length) break;
    rows.push(...data);
    if (data.length < size) break;
  }
  return rows;
}

export async function loadYearOverview(
  supabase: SupabaseClient,
  year: number,
  memberId?: string
): Promise<YearOverview> {
  const from = `${year}-01-01`;
  const to = `${year}-12-31`;

  let membersQuery = supabase
    .from("team_members")
    .select("id, full_name, preferred_name")
    .is("access_removed_at", null)
    .order("full_name");
  if (memberId) membersQuery = membersQuery.eq("id", memberId);

  const [membersRes, messages, stars, orders, emails, liveAccounts] = await Promise.all([
    membersQuery,
    pullPages<{ team_member_id: string; received_date: string }>((start, end) => {
      let query = supabase
        .from("messages")
        .select("team_member_id, received_date")
        .gte("received_date", from)
        .lte("received_date", to);
      if (memberId) query = query.eq("team_member_id", memberId);
      return query.range(start, end);
    }),
    pullPages<{ team_member_id: string; received_date: string }>((start, end) => {
      let query = supabase
        .from("five_star_reviews")
        .select("team_member_id, received_date")
        .gte("received_date", from)
        .lte("received_date", to);
      if (memberId) query = query.eq("team_member_id", memberId);
      return query.range(start, end);
    }),
    pullPages<{ team_member_id: string; received_date: string; order_amount: number | null; currency: string | null }>(
      (start, end) => {
        let query = supabase
          .from("orders_received")
          .select("team_member_id, received_date, order_amount, currency")
          .gte("received_date", from)
          .lte("received_date", to);
        if (memberId) query = query.eq("team_member_id", memberId);
        return query.range(start, end);
      }
    ),
    pullPages<{ team_member_id: string; received_date: string }>((start, end) => {
      let query = supabase
        .from("email_records")
        .select("team_member_id, received_date")
        .gte("received_date", from)
        .lte("received_date", to);
      if (memberId) query = query.eq("team_member_id", memberId);
      return query.range(start, end);
    }),
    pullPages<{ team_member_id: string; opening_date: string | null; created_at: string }>((start, end) => {
      let query = supabase
        .from("fiverr_accounts")
        .select("team_member_id, opening_date, created_at")
        .is("archived_at", null)
        .neq("status", "reserved");
      if (memberId) query = query.eq("team_member_id", memberId);
      return query.range(start, end);
    }),
  ]);

  const people = new Map<string, YearPerson>();
  for (const member of membersRes.data ?? []) {
    people.set(member.id, {
      id: member.id,
      fullName: member.full_name,
      preferredName: member.preferred_name,
      months: Array.from({ length: 12 }, () => emptyCounts()),
      totals: emptyCounts(),
      accountsLive: 0,
    });
  }

  function person(id: string) {
    return people.get(id) ?? null;
  }

  function bump(id: string, month: number | null, key: keyof YearCounts, amount = 1) {
    const row = person(id);
    if (!row || month == null || amount === 0) return;
    addCounts(row.months[month], key, amount);
    addCounts(row.totals, key, amount);
  }

  for (const row of messages) {
    bump(row.team_member_id, monthIndex(row.received_date, year, false), "messages");
  }
  for (const row of stars) {
    bump(row.team_member_id, monthIndex(row.received_date, year, false), "stars");
  }
  for (const row of emails) {
    bump(row.team_member_id, monthIndex(row.received_date, year, false), "emails");
  }
  for (const row of orders) {
    const month = monthIndex(row.received_date, year, false);
    bump(row.team_member_id, month, "orders");
    const amount = Number(row.order_amount) || 0;
    const currency = (row.currency || "USD").toUpperCase();
    if (amount > 0 && currency === "USD") bump(row.team_member_id, month, "moneyUsd", amount);
  }
  for (const row of liveAccounts) {
    const member = person(row.team_member_id);
    if (member) member.accountsLive += 1;
    const source = row.opening_date || row.created_at;
    const month = monthIndex(source, year, !row.opening_date);
    bump(row.team_member_id, month, "accounts");
  }

  let actualsQuery = supabase
    .from("member_month_actuals")
    .select("team_member_id, year_month, book_pages, gigs_written, fiverr_net, outside_income")
    .gte("year_month", `${year}-01`)
    .lte("year_month", `${year}-12`);
  if (memberId) actualsQuery = actualsQuery.eq("team_member_id", memberId);
  const { data: actuals } = await actualsQuery;
  for (const row of actuals ?? []) {
    const month = Number(String(row.year_month).slice(5, 7)) - 1;
    if (month < 0 || month > 11) continue;
    bump(row.team_member_id, month, "pages", Number(row.book_pages) || 0);
    bump(row.team_member_id, month, "gigs", Number(row.gigs_written) || 0);
    const income = (Number(row.fiverr_net) || 0) + (Number(row.outside_income) || 0);
    bump(row.team_member_id, month, "moneyUsd", income);
  }

  const list = [...people.values()].sort((a, b) => {
    if (b.totals.messages !== a.totals.messages) return b.totals.messages - a.totals.messages;
    return a.fullName.localeCompare(b.fullName);
  });

  const months = Array.from({ length: 12 }, () => emptyCounts());
  const totals = emptyCounts();
  let accountsLive = 0;
  const keys = Object.keys(totals) as (keyof YearCounts)[];
  for (const member of list) {
    accountsLive += member.accountsLive;
    for (const key of keys) totals[key] += member.totals[key];
    member.months.forEach((month, index) => {
      for (const key of keys) months[index][key] += month[key];
    });
  }

  return { year, months, totals, accountsLive, people: list };
}
