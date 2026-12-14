import Link from "next/link";
import { formatMoney } from "@/lib/money/earnings";
import { YEAR_MONTHS, type YearCounts, type YearOverview } from "@/lib/year/overview";
import { YearHead } from "@/components/year/year-head";

const ROWS: { key: keyof YearCounts; label: string; money?: boolean }[] = [
  { key: "messages", label: "Messages" },
  { key: "accounts", label: "Accounts opened" },
  { key: "stars", label: "5 stars" },
  { key: "orders", label: "Orders" },
  { key: "emails", label: "Emails" },
  { key: "pages", label: "Pages" },
  { key: "gigs", label: "Gigs" },
  { key: "moneyUsd", label: "Money (USD)", money: true },
];

function cell(value: number, money: boolean) {
  if (money) return value > 0 ? formatMoney(value) : "—";
  return value > 0 ? String(value) : "—";
}

export function YearBoard({
  overview,
  years,
  showMoney,
  showPeople,
  showPicker = true,
  path = "/year",
}: {
  overview: YearOverview;
  years: number[];
  showMoney: boolean;
  showPeople: boolean;
  showPicker?: boolean;
  path?: string;
}) {
  const rows = showMoney ? ROWS : ROWS.filter((row) => !row.money);

  return (
    <div className="space-y-6">
      {showPicker ? (
        <div className="flex flex-wrap gap-2">
          {years.map((year) => (
            <Link
              key={year}
              href={`${path}?year=${year}`}
              className={`rounded-full px-3 py-1 text-sm font-semibold ${
                year === overview.year ? "bg-[#7b1e3a] text-white" : "bg-white text-neutral-600 border"
              }`}
            >
              {year}
            </Link>
          ))}
        </div>
      ) : null}

      <YearHead
        overview={overview}
        title={showPeople ? "The whole team" : "Your year"}
        detail="Each month adds the records saved here to the pages, gigs, and income already logged for that month."
        href={`${path}?year=${overview.year}`}
        showMoney={showMoney}
      />

      <div className="overflow-x-auto rounded-2xl border bg-white">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b bg-neutral-50 text-left text-neutral-500">
              <th className="p-3 font-medium">Month</th>
              {YEAR_MONTHS.map((month) => (
                <th key={month} className="p-3 text-right font-medium">
                  {month}
                </th>
              ))}
              <th className="p-3 text-right font-medium">Year</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-b">
                <td className="p-3 font-medium text-neutral-800">{row.label}</td>
                {overview.months.map((month, index) => (
                  <td key={YEAR_MONTHS[index]} className="p-3 text-right tabular-nums text-neutral-700">
                    {cell(month[row.key], Boolean(row.money))}
                  </td>
                ))}
                <td className="p-3 text-right font-semibold tabular-nums text-neutral-900">
                  {cell(overview.totals[row.key], Boolean(row.money))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showPeople ? (
        <div className="overflow-x-auto rounded-2xl border bg-white">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b bg-neutral-50 text-left text-neutral-500">
                <th className="p-3 font-medium">Team member</th>
                <th className="p-3 text-right font-medium">Messages</th>
                <th className="p-3 text-right font-medium">Accounts</th>
                <th className="p-3 text-right font-medium">Opened</th>
                <th className="p-3 text-right font-medium">5 stars</th>
                <th className="p-3 text-right font-medium">Orders</th>
                <th className="p-3 text-right font-medium">Emails</th>
                <th className="p-3 text-right font-medium">Pages</th>
                <th className="p-3 text-right font-medium">Gigs</th>
                {showMoney ? <th className="p-3 text-right font-medium">Money</th> : null}
              </tr>
            </thead>
            <tbody>
              {overview.people.map((person) => (
                <tr key={person.id} className="border-b hover:bg-neutral-50">
                  <td className="p-3">
                    <Link href={`/team-members/${person.id}`} className="font-semibold text-neutral-900 hover:text-[#7b1e3a]">
                      {person.preferredName || person.fullName}
                    </Link>
                    {person.preferredName ? <p className="text-xs text-neutral-400">{person.fullName}</p> : null}
                  </td>
                  <td className="p-3 text-right tabular-nums">{person.totals.messages}</td>
                  <td className="p-3 text-right tabular-nums">{person.accountsLive}</td>
                  <td className="p-3 text-right tabular-nums">{person.totals.accounts}</td>
                  <td className="p-3 text-right tabular-nums">{person.totals.stars}</td>
                  <td className="p-3 text-right tabular-nums">{person.totals.orders}</td>
                  <td className="p-3 text-right tabular-nums">{person.totals.emails}</td>
                  <td className="p-3 text-right tabular-nums">{person.totals.pages}</td>
                  <td className="p-3 text-right tabular-nums">{person.totals.gigs}</td>
                  {showMoney ? (
                    <td className="p-3 text-right font-semibold tabular-nums">
                      {formatMoney(person.totals.moneyUsd)}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
