import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getUserScope } from "@/lib/auth/scope";
import { currentYearMonth } from "@/lib/utils/dates";
import { loadYearOverview } from "@/lib/year/overview";
import { YearBoard } from "@/components/year/year-board";

export default async function TeamYearSummaryPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const scope = await getUserScope();
  if (!scope) redirect("/login");
  if (!scope.roleSlugs.includes("super_admin")) redirect("/year");

  const params = await searchParams;
  const now = Number(currentYearMonth().slice(0, 4));
  const requested = Number(params.year);
  const year = Number.isInteger(requested) && requested >= 2020 && requested <= now + 1 ? requested : now;
  const years = [now, now - 1, now - 2, now - 3].filter((value) => value >= 2020);
  const supabase = await createClient();
  const team = await loadYearOverview(supabase, year);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#7b1e3a]">Whole team</p>
          <h1 className="mt-1 text-2xl font-extrabold text-neutral-900">Team year summary</h1>
          <p className="mt-1 max-w-2xl text-sm text-neutral-500">
            One PDF for every active member. Each month already includes the pages, gigs, and income from that month,
            added to the orders saved on this site.
          </p>
        </div>
        <a
          href={`/api/year/team-record?year=${year}`}
          className="inline-flex items-center rounded-full bg-[#7b1e3a] px-4 py-2 text-sm font-semibold text-white"
        >
          Download team summary PDF
        </a>
      </div>
      <p className="text-sm text-neutral-500">
        <Link href={`/year?year=${year}`} className="font-semibold text-[#7b1e3a] hover:underline">
          Back to year overview
        </Link>
      </p>
      <YearBoard overview={team} years={years} showMoney showPeople path="/year/summary" />
    </div>
  );
}
