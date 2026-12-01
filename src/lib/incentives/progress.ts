import type { SupabaseClient } from "@supabase/supabase-js";
import { lagosDayEndIso, lagosDayStartIso } from "@/lib/weekly-evaluation/week";
import { getMemberImageUrl } from "@/lib/storage/member-uploads";
import { INCENTIVE_SLOTS, placeFromScore, reasonsFromNote, type PickPlace } from "@/lib/incentives/catalog";
import { applyFiverrFee } from "@/lib/money/earnings";
import { countsAsFiveStar, displayStarRating } from "@/lib/incentives/star-rating";

export interface ProgressMember {
  id: string;
  full_name: string;
}

export interface StarEvidence {
  id: string;
  team_member_id: string;
  buyer_name: string | null;
  received_date: string;
  screenshot_path: string;
  url: string | null;
  star_rating: number;
}

export interface ManualPick {
  picked: boolean;
  place: PickPlace;
  reasons: string[];
  note: string;
}

export interface EarningNote {
  id: string;
  team_member_id: string;
  note: string;
}

export interface MonthPack {
  auto: Record<string, Record<string, number>>;
  manual: Record<string, Record<string, ManualPick>>;
  stars: StarEvidence[];
  earningNotes: EarningNote[];
}

export async function fetchAll<T>(
  run: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
) {
  const pageSize = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await run(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < pageSize) return rows;
  }
}

/**
 * Dollars a member keeps. Fiverr totals lose the 20% fee first.
 * $800 on Fiverr counts as $640. Outside payments stay as recorded.
 */
function keptDollars(
  row: {
    amount: number | null;
    currency: string | null;
    payment_source: string | null;
    gross_amount?: number | null;
    fee_amount?: number | null;
  },
  rates: Record<string, number> | null
) {
  const amount = Number(row.amount ?? 0);
  const gross = Number(row.gross_amount ?? 0);
  const fee = Number(row.fee_amount ?? 0);
  if (row.payment_source === "outside") return dollars(amount, row.currency, rates);

  if (fee > 0) {
    if (gross > 0) return dollars(Math.round((gross - fee) * 100) / 100, row.currency, rates);
    const impliedFee = Math.round(amount * 0.2 * 100) / 100;
    if (amount > fee && Math.abs(fee - impliedFee) < 0.02) {
      return dollars(Math.round((amount - fee) * 100) / 100, row.currency, rates);
    }
    return dollars(amount, row.currency, rates);
  }
  if (gross > 0 && amount > 0 && amount < gross) return dollars(amount, row.currency, rates);

  const base = gross > 0 ? gross : amount;
  return dollars(applyFiverrFee(base).net, row.currency || "USD", rates);
}

/** Turn a saved amount into dollars. The bar never shows Naira. */
function dollars(
  amount: number | null | undefined,
  currency: string | null | undefined,
  rates: Record<string, number> | null
) {
  const value = Number(amount ?? 0);
  if (!Number.isFinite(value) || value <= 0) return 0;
  const code = (currency || "USD").toUpperCase();
  if (code === "USD") return value;
  if (!rates?.[code] || !rates.USD) return 0;
  const usd = (value / rates[code]) * rates.USD;
  return Number.isFinite(usd) ? Math.round(usd * 100) / 100 : 0;
}

async function loadRateTable(): Promise<Record<string, number> | null> {
  try {
    if (typeof window === "undefined") {
      const { fetchExchangeRates } = await import("@/lib/currency/fetch-rates");
      return (await fetchExchangeRates())?.rates ?? null;
    }
    const response = await fetch("/api/currency/rates");
    const body = (await response.json()) as { rates?: Record<string, number> };
    return body.rates ?? null;
  } catch {
    return null;
  }
}

type ScoreRow = {
  slot: string;
  team_member_id: string;
  score: number | null;
  note: string | null;
};

async function loadScoreRows(db: SupabaseClient, yearMonth: string): Promise<ScoreRow[]> {
  try {
    return await fetchAll<ScoreRow>((from, to) =>
      db
        .from("incentive_scores")
        .select("slot, team_member_id, score, note")
        .eq("year_month", yearMonth)
        .range(from, to)
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!/note/i.test(message)) throw error;
    const rows = await fetchAll<Omit<ScoreRow, "note">>((from, to) =>
      db
        .from("incentive_scores")
        .select("slot, team_member_id, score")
        .eq("year_month", yearMonth)
        .range(from, to)
    );
    return rows.map((row) => ({ ...row, note: null }));
  }
}

function monthBounds(yearMonth: string) {
  const [year, month] = yearMonth.split("-").map(Number);
  const last = new Date(year, month, 0).getDate();
  return {
    from: `${yearMonth}-01`,
    to: `${yearMonth}-${String(last).padStart(2, "0")}`,
  };
}

export function monthLabel(yearMonth: string) {
  const [year, month] = yearMonth.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("en-NG", {
    month: "long",
    year: "numeric",
  });
}

export function shiftMonth(yearMonth: string, delta: number) {
  const [year, month] = yearMonth.split("-").map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

const EDITED_NOTE = "EDITED|";

type OrderRow = {
  id: string;
  team_member_id: string;
  order_amount: number | null;
  currency: string | null;
  payment_source?: string | null;
  gross_amount?: number | null;
  fee_amount?: number | null;
  notes?: string | null;
  edit_note?: string | null;
  edited_at?: string | null;
};

function orderEditNote(row: OrderRow) {
  const written = (row.edit_note ?? "").trim();
  if (written) return written;
  const notes = (row.notes ?? "").trim();
  if (notes.startsWith(EDITED_NOTE)) return notes.slice(EDITED_NOTE.length).trim();
  return "";
}

function orderWasEdited(row: OrderRow) {
  return Boolean(row.edited_at) || (row.notes ?? "").trim().startsWith(EDITED_NOTE);
}

async function loadOrderRows(
  db: SupabaseClient,
  bounds: { from: string; to: string }
): Promise<OrderRow[]> {
  const run = (columns: string) =>
    fetchAll<OrderRow>((from, to) => {
      const query = db
        .from("orders_received")
        .select(columns)
        .gte("received_date", bounds.from)
        .lte("received_date", bounds.to)
        .range(from, to);
      return query as unknown as PromiseLike<{
        data: OrderRow[] | null;
        error: { message: string } | null;
      }>;
    });
  try {
    return await run(
      "id, team_member_id, order_amount, currency, payment_source, gross_amount, fee_amount, notes, edit_note, edited_at"
    );
  } catch {
    try {
      return await run(
        "id, team_member_id, order_amount, currency, payment_source, gross_amount, fee_amount, notes"
      );
    } catch {
      return run("id, team_member_id, order_amount, currency, notes");
    }
  }
}

async function loadStarRows(db: SupabaseClient, bounds: { from: string; to: string }) {
  const run = (columns: string) =>
    fetchAll<{
      id: string;
      team_member_id: string;
      buyer_name: string | null;
      received_date: string;
      screenshot_path: string;
      star_rating?: number | null;
      note?: string | null;
    }>((from, to) => {
      const query = db
        .from("five_star_reviews")
        .select(columns)
        .gte("received_date", bounds.from)
        .lte("received_date", bounds.to)
        .order("received_date", { ascending: false })
        .range(from, to);
      return query as unknown as PromiseLike<{
        data: {
          id: string;
          team_member_id: string;
          buyer_name: string | null;
          received_date: string;
          screenshot_path: string;
          star_rating?: number | null;
          note?: string | null;
        }[] | null;
        error: { message: string } | null;
      }>;
    });
  try {
    return await run(
      "id, team_member_id, buyer_name, received_date, screenshot_path, star_rating, note"
    );
  } catch {
    return run("id, team_member_id, buyer_name, received_date, screenshot_path");
  }
}

export async function loadMonthPack(db: SupabaseClient, yearMonth: string): Promise<MonthPack> {
  const bounds = monthBounds(yearMonth);
  const rates = await loadRateTable();
  const createdFrom = lagosDayStartIso(bounds.from);
  const createdTo = lagosDayEndIso(bounds.to);

  const [prospects, earnings, orders, openedAccounts, createdAccounts, messages, scores, starPage] =
    await Promise.all([
      fetchAll<{
        team_member_id: string;
        prospects_count: number | null;
        office_prospects_count: number | null;
      }>((from, to) =>
        db
          .from("member_prospect_entries")
          .select("team_member_id, prospects_count, office_prospects_count")
          .gte("logged_date", bounds.from)
          .lte("logged_date", bounds.to)
          .range(from, to)
      ),
      fetchAll<{
        team_member_id: string;
        amount: number | null;
        currency: string | null;
        payment_source: string | null;
        gross_amount: number | null;
        fee_amount: number | null;
      }>((from, to) =>
        db
          .from("member_weekly_earnings")
          .select("team_member_id, amount, currency, payment_source, gross_amount, fee_amount")
          .eq("year_month", yearMonth)
          .range(from, to)
      ),
      loadOrderRows(db, bounds),
      fetchAll<{ id: string; team_member_id: string }>((from, to) =>
        db
          .from("fiverr_accounts")
          .select("id, team_member_id")
          .gte("opening_date", bounds.from)
          .lte("opening_date", bounds.to)
          .is("archived_at", null)
          .neq("status", "reserved")
          .range(from, to)
      ),
      fetchAll<{ id: string; team_member_id: string }>((from, to) =>
        db
          .from("fiverr_accounts")
          .select("id, team_member_id")
          .is("opening_date", null)
          .gte("created_at", createdFrom)
          .lte("created_at", createdTo)
          .is("archived_at", null)
          .neq("status", "reserved")
          .range(from, to)
      ),
      fetchAll<{ team_member_id: string }>((from, to) =>
        db
          .from("messages")
          .select("team_member_id")
          .gte("received_date", bounds.from)
          .lte("received_date", bounds.to)
          .range(from, to)
      ),
      loadScoreRows(db, yearMonth),
      loadStarRows(db, bounds),
    ]);

  const add = (bucket: Record<string, number>, id: string | null, amount: number) => {
    if (!id) return;
    bucket[id] = (bucket[id] ?? 0) + amount;
  };
  const loggedProspects: Record<string, number> = {};
  const office: Record<string, number> = {};
  for (const row of prospects) {
    add(loggedProspects, row.team_member_id, Number(row.prospects_count ?? 0));
    add(office, row.team_member_id, Number(row.office_prospects_count ?? 0));
  }
  const weeklyEarn: Record<string, number> = {};
  for (const row of earnings) {
    add(weeklyEarn, row.team_member_id, keptDollars(row, rates));
  }
  const orderEarn: Record<string, number> = {};
  const earningNotes: EarningNote[] = [];
  for (const row of orders) {
    const note = orderEditNote(row);
    if (note) earningNotes.push({ id: row.id, team_member_id: row.team_member_id, note });
    const kept = orderWasEdited(row)
      ? dollars(row.order_amount, row.currency, rates)
      : keptDollars(
          {
            amount: row.order_amount,
            currency: row.currency,
            payment_source: row.payment_source ?? null,
            gross_amount: row.gross_amount,
            fee_amount: row.fee_amount,
          },
          rates
        );
    add(orderEarn, row.team_member_id, kept);
  }
  const earn: Record<string, number> = {};
  for (const id of new Set([...Object.keys(weeklyEarn), ...Object.keys(orderEarn)])) {
    const fromOrders = orderEarn[id] ?? 0;
    const weekly = weeklyEarn[id] ?? 0;
    earn[id] = fromOrders > 0 ? fromOrders : weekly;
  }
  const opened: Record<string, number> = {};
  const seenAccounts = new Set<string>();
  for (const row of [...openedAccounts, ...createdAccounts]) {
    if (seenAccounts.has(row.id)) continue;
    seenAccounts.add(row.id);
    add(opened, row.team_member_id, 1);
  }
  const received: Record<string, number> = {};
  for (const row of messages) add(received, row.team_member_id, 1);
  const stars = await Promise.all(
    starPage.map(async (review) => ({
      id: review.id,
      team_member_id: review.team_member_id,
      buyer_name: review.buyer_name,
      received_date: review.received_date,
      screenshot_path: review.screenshot_path,
      url: await getMemberImageUrl(db, review.screenshot_path),
      star_rating: displayStarRating(review),
    }))
  );
  const starCounts: Record<string, number> = {};
  for (const row of starPage) {
    if (countsAsFiveStar(row)) add(starCounts, row.team_member_id, 1);
  }

  const manual: Record<string, Record<string, ManualPick>> = {};
  for (const slot of INCENTIVE_SLOTS) {
    if (slot.source === "manual") manual[slot.slot] = {};
  }
  for (const row of scores) {
    if (!manual[row.slot]) manual[row.slot] = {};
    const score = Number(row.score ?? 0);
    if (score <= 0) continue;
    const note = (row.note ?? "").trim();
    manual[row.slot][row.team_member_id] = {
      picked: true,
      place: placeFromScore(score),
      reasons: reasonsFromNote(note),
      note,
    };
  }

  return {
    auto: {
      prospects: loggedProspects,
      office_prospects: office,
      top_earner: earn,
      top_accounts: opened,
      top_messages: received,
      five_stars: starCounts,
    },
    manual,
    stars,
    earningNotes,
  };
}
