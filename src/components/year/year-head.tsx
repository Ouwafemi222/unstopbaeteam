import Link from "next/link";
import { BookOpen, Briefcase, CalendarRange, Mail, MessageSquare, PenLine, Star, Trophy } from "lucide-react";
import { formatMoney } from "@/lib/money/earnings";
import { currentYearMonth } from "@/lib/utils/dates";
import { YEAR_MONTHS, type YearOverview } from "@/lib/year/overview";

export function YearHead({
  overview,
  title,
  detail,
  href,
  showMoney,
}: {
  overview: YearOverview;
  title: string;
  detail: string;
  href: string;
  showMoney: boolean;
}) {
  const current = currentYearMonth();
  const currentIndex = current.startsWith(`${overview.year}-`) ? Number(current.slice(5, 7)) - 1 : -1;
  const cards = [
    { label: "Messages", value: String(overview.totals.messages), icon: MessageSquare },
    {
      label: "Accounts",
      value: String(overview.accountsLive),
      note: `${overview.totals.accounts} opened in ${overview.year}`,
      icon: Briefcase,
    },
    { label: "5 stars", value: String(overview.totals.stars), icon: Star },
    { label: "Orders", value: String(overview.totals.orders), icon: Trophy },
    { label: "Emails", value: String(overview.totals.emails), icon: Mail },
    { label: "Book pages", value: String(overview.totals.pages), icon: BookOpen },
    { label: "Gigs written", value: String(overview.totals.gigs), icon: PenLine },
  ];

  return (
    <section className="rounded-2xl border border-[#7b1e3a]/15 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#7b1e3a]">
            <CalendarRange className="h-3.5 w-3.5" />
            {overview.year} overhead
          </p>
          <h2 className="mt-1 text-lg font-extrabold text-neutral-900">{title}</h2>
          <p className="mt-1 max-w-2xl text-sm text-neutral-500">{detail}</p>
        </div>
        <Link href={href} className="text-sm font-semibold text-[#7b1e3a] hover:underline">
          Open the year
        </Link>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {cards.map((card) => (
          <div key={card.label} className="rounded-xl bg-[#f6e8ec] px-3 py-3">
            <card.icon className="h-4 w-4 text-[#7b1e3a]" />
            <p className="mt-2 text-2xl font-extrabold tabular-nums text-neutral-900">{card.value}</p>
            <p className="text-xs font-medium text-neutral-600">{card.label}</p>
            {card.note ? <p className="mt-0.5 text-[11px] text-neutral-500">{card.note}</p> : null}
          </div>
        ))}
        {showMoney ? (
          <div className="rounded-xl bg-[#5c1228] px-3 py-3 text-white">
            <p className="text-xs font-medium text-white/80">Money in {overview.year}</p>
            <p className="mt-2 text-2xl font-extrabold tabular-nums">{formatMoney(overview.totals.moneyUsd)}</p>
            <p className="text-[11px] text-white/70">From order dates, in dollars</p>
          </div>
        ) : null}
      </div>

      <div className="mt-4 grid grid-cols-6 gap-1.5 sm:grid-cols-12">
        {YEAR_MONTHS.map((label, index) => (
          <div
            key={label}
            className={`rounded-lg px-1 py-2 text-center ${
              index === currentIndex ? "bg-[#7b1e3a] text-white" : "bg-neutral-50 text-neutral-600"
            }`}
          >
            <p className="text-[10px] font-bold uppercase">{label}</p>
            <p className="text-sm font-extrabold tabular-nums">{overview.months[index].messages}</p>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-neutral-400">Each month shows how many messages were recorded that month.</p>
    </section>
  );
}
