import type { SupabaseClient } from "@supabase/supabase-js";
import { lagosToday } from "@/lib/utils/dates";
import { getMemberImageUrl } from "@/lib/storage/member-uploads";
import { formatMoney } from "@/lib/money/earnings";

export type MemoryKind = "message" | "order" | "star" | "account" | "email";

export interface DayMemory {
  id: string;
  kind: MemoryKind;
  date: string;
  yearsAgo: number;
  title: string;
  detail: string;
  memberName: string;
  href: string;
  imageUrl: string | null;
}

export interface OnThisDay {
  label: string;
  memories: DayMemory[];
}

function memberName(value: unknown) {
  const row = Array.isArray(value) ? value[0] : value;
  if (!row || typeof row !== "object") return "A teammate";
  const named = row as { preferred_name?: string | null; full_name?: string | null };
  return named.preferred_name || named.full_name || "A teammate";
}

function datesFor(today: ReturnType<typeof lagosToday>) {
  const dates: string[] = [];
  for (let year = today.year; year >= today.year - 8; year -= 1) {
    dates.push(`${year}-${today.month}-${today.day}`);
  }
  return dates;
}

async function safeRows<T>(
  run: () => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
) {
  const { data, error } = await run();
  if (error) return [] as T[];
  return data ?? [];
}

export async function loadOnThisDay(
  supabase: SupabaseClient,
  options?: { memberId?: string; links?: "team" | "mine"; showMoney?: boolean }
): Promise<OnThisDay> {
  const today = lagosToday();
  const dates = datesFor(today);
  const mine = options?.links === "mine";
  const hrefs = {
    message: mine ? "/my-messages" : "/messages",
    order: mine ? "/my-orders" : "/orders",
    star: mine ? "/my-stars" : "/stars",
    account: mine ? "/my-accounts" : "/accounts",
    email: mine ? "/my-emails" : "/emails",
  };

  const memberId = options?.memberId;

  const [messages, orders, stars, accounts, emails] = await Promise.all([
    safeRows<{
      id: string;
      received_date: string;
      gig_name: string | null;
      prospect_name: string | null;
      screenshot_path: string | null;
      team_member: unknown;
    }>(() => {
      let query = supabase
        .from("messages")
        .select("id, received_date, gig_name, prospect_name, screenshot_path, team_member:team_members(full_name, preferred_name)")
        .in("received_date", dates);
      if (memberId) query = query.eq("team_member_id", memberId);
      return query.limit(40);
    }),
    safeRows<{
      id: string;
      received_date: string;
      gig_name: string | null;
      buyer_name: string | null;
      order_amount: number | null;
      currency: string | null;
      screenshot_path?: string | null;
      team_member: unknown;
    }>(async () => {
      let rich = supabase
        .from("orders_received")
        .select(
          "id, received_date, gig_name, buyer_name, order_amount, currency, screenshot_path, team_member:team_members(full_name, preferred_name)"
        )
        .in("received_date", dates);
      if (memberId) rich = rich.eq("team_member_id", memberId);
      const first = await rich.limit(40);
      if (!first.error || !/screenshot_path/i.test(first.error.message)) return first;
      let plain = supabase
        .from("orders_received")
        .select(
          "id, received_date, gig_name, buyer_name, order_amount, currency, team_member:team_members(full_name, preferred_name)"
        )
        .in("received_date", dates);
      if (memberId) plain = plain.eq("team_member_id", memberId);
      return plain.limit(40);
    }),
    safeRows<{
      id: string;
      received_date: string;
      gig_name: string | null;
      buyer_name: string | null;
      screenshot_path: string | null;
      team_member: unknown;
    }>(() => {
      let query = supabase
        .from("five_star_reviews")
        .select("id, received_date, gig_name, buyer_name, screenshot_path, team_member:team_members(full_name, preferred_name)")
        .in("received_date", dates);
      if (memberId) query = query.eq("team_member_id", memberId);
      return query.limit(40);
    }),
    safeRows<{
      id: string;
      username: string;
      opening_date: string | null;
      team_member: unknown;
    }>(() => {
      let query = supabase
        .from("fiverr_accounts")
        .select("id, username, opening_date, team_member:team_members(full_name, preferred_name)")
        .in("opening_date", dates)
        .is("archived_at", null);
      if (memberId) query = query.eq("team_member_id", memberId);
      return query.limit(40);
    }),
    safeRows<{
      id: string;
      received_date: string;
      subject: string | null;
      sender_name: string | null;
      team_member: unknown;
    }>(() => {
      let query = supabase
        .from("email_records")
        .select("id, received_date, subject, sender_name, team_member:team_members(full_name, preferred_name)")
        .in("received_date", dates);
      if (memberId) query = query.eq("team_member_id", memberId);
      return query.limit(40);
    }),
  ]);

  const memories: DayMemory[] = [];

  for (const row of messages) {
    memories.push({
      id: `message-${row.id}`,
      kind: "message",
      date: row.received_date,
      yearsAgo: today.year - Number(row.received_date.slice(0, 4)),
      title: row.gig_name || row.prospect_name || "A message came in",
      detail: "Message",
      memberName: memberName(row.team_member),
      href: hrefs.message,
      imageUrl: row.screenshot_path,
    });
  }
  for (const row of orders) {
    const amount = Number(row.order_amount) || 0;
    const money =
      options?.showMoney && amount > 0 ? formatMoney(amount, row.currency || "USD") : null;
    memories.push({
      id: `order-${row.id}`,
      kind: "order",
      date: row.received_date,
      yearsAgo: today.year - Number(row.received_date.slice(0, 4)),
      title: row.gig_name || row.buyer_name || "An order landed",
      detail: money ? `Order · ${money}` : "Order",
      memberName: memberName(row.team_member),
      href: hrefs.order,
      imageUrl: row.screenshot_path ?? null,
    });
  }
  for (const row of stars) {
    memories.push({
      id: `star-${row.id}`,
      kind: "star",
      date: row.received_date,
      yearsAgo: today.year - Number(row.received_date.slice(0, 4)),
      title: row.gig_name || row.buyer_name || "A star review",
      detail: "5 star review",
      memberName: memberName(row.team_member),
      href: hrefs.star,
      imageUrl: row.screenshot_path,
    });
  }
  for (const row of accounts) {
    if (!row.opening_date) continue;
    memories.push({
      id: `account-${row.id}`,
      kind: "account",
      date: row.opening_date,
      yearsAgo: today.year - Number(row.opening_date.slice(0, 4)),
      title: `@${row.username}`,
      detail: "Account opened",
      memberName: memberName(row.team_member),
      href: hrefs.account,
      imageUrl: null,
    });
  }
  for (const row of emails) {
    memories.push({
      id: `email-${row.id}`,
      kind: "email",
      date: row.received_date,
      yearsAgo: today.year - Number(row.received_date.slice(0, 4)),
      title: row.subject || row.sender_name || "An email was logged",
      detail: "Email",
      memberName: memberName(row.team_member),
      href: hrefs.email,
      imageUrl: null,
    });
  }

  memories.sort((a, b) => a.yearsAgo - b.yearsAgo || a.kind.localeCompare(b.kind));
  const shown = memories.slice(0, 18);
  await Promise.all(
    shown.map(async (memory) => {
      if (!memory.imageUrl) return;
      memory.imageUrl = await getMemberImageUrl(supabase, memory.imageUrl);
    })
  );

  return { label: today.label, memories: shown };
}
