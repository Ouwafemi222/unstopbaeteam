import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/money/earnings";
import { currentYearMonth } from "@/lib/utils/dates";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

interface ActualRow {
  year_month: string;
  book_pages: number;
  gigs_written: number;
  fiverr_net: number;
  outside_income: number;
}

export async function MonthActualsBoard({
  teamMemberId,
  year,
}: {
  teamMemberId: string;
  year: number;
}) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("member_month_actuals")
    .select("year_month, book_pages, gigs_written, fiverr_net, outside_income")
    .eq("team_member_id", teamMemberId)
    .gte("year_month", `${year}-01`)
    .lte("year_month", `${year}-12`)
    .order("year_month");

  if (error || !data?.length) return null;

  const byMonth = new Map((data as ActualRow[]).map((row) => [row.year_month, row]));
  const months = MONTHS.map((label, index) => {
    const key = `${year}-${String(index + 1).padStart(2, "0")}`;
    const row = byMonth.get(key);
    return {
      label,
      key,
      pages: Number(row?.book_pages) || 0,
      gigs: Number(row?.gigs_written) || 0,
      fiverr: Number(row?.fiverr_net) || 0,
      outside: Number(row?.outside_income) || 0,
    };
  });
  const pages = months.reduce((sum, month) => sum + month.pages, 0);
  const gigs = months.reduce((sum, month) => sum + month.gigs, 0);
  const fiverr = months.reduce((sum, month) => sum + month.fiverr, 0);
  const outside = months.reduce((sum, month) => sum + month.outside, 0);
  const current = currentYearMonth();

  return (
    <section className="rounded-3xl border border-[#7b1e3a]/15 bg-white p-4 shadow-sm sm:p-5">
      <p className="text-xs font-bold uppercase tracking-wider text-[#7b1e3a]">Monthly record</p>
      <h2 className="mt-1 text-lg font-extrabold text-neutral-900">{year}</h2>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Total label="Book pages" value={String(pages)} />
        <Total label="Gigs written" value={String(gigs)} />
        <Total label="Fiverr net" value={formatMoney(fiverr)} />
        <Total label="Outside Fiverr" value={formatMoney(outside)} />
        <div className="col-span-2">
          <Total label="All income" value={formatMoney(fiverr + outside)} />
        </div>
      </div>
      <ul className="mt-4 divide-y divide-neutral-100">
        {months.map((month) => {
          const now = month.key === current;
          return (
            <li
              key={month.key}
              className={`grid grid-cols-2 gap-x-3 gap-y-1 py-3 text-sm sm:grid-cols-[8rem_1fr_1fr_1fr_1fr] ${
                now ? "rounded-xl bg-[#f6e8ec] px-2" : ""
              }`}
            >
              <span className="font-semibold text-neutral-900">
                {month.label}
                {now ? " · now" : ""}
              </span>
              <span className="tabular-nums text-neutral-600">{month.pages} pg</span>
              <span className="tabular-nums text-neutral-600">{month.gigs} gigs</span>
              <span className="tabular-nums text-neutral-600">{formatMoney(month.fiverr)} Fv</span>
              <span className="tabular-nums text-neutral-600">{formatMoney(month.outside)} out</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-neutral-200 px-4 py-3 text-center">
      <p className="text-2xl font-extrabold tabular-nums text-[#7b1e3a]">{value}</p>
      <p className="text-xs text-neutral-500">{label}</p>
    </div>
  );
}
