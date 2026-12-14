import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getUserScope } from "@/lib/auth/scope";
import { currentYearMonth } from "@/lib/utils/dates";
import { loadYearOverview } from "@/lib/year/overview";
import { YearBoard } from "@/components/year/year-board";

export default async function YearPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const scope = await getUserScope();
  if (!scope) redirect("/login");

  const params = await searchParams;
  const now = Number(currentYearMonth().slice(0, 4));
  const requested = Number(params.year);
  const year = Number.isInteger(requested) && requested >= 2020 && requested <= now + 1 ? requested : now;
  const years = [now, now - 1, now - 2, now - 3].filter((value) => value >= 2020);
  const supabase = await createClient();
  const mineId = scope.teamMember?.id;
  const [team, mine] = await Promise.all([
    loadYearOverview(supabase, year),
    mineId ? loadYearOverview(supabase, year, mineId) : Promise.resolve(null),
  ]);
  const showTeamMoney = scope.roleSlugs.includes("super_admin");

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-[#7b1e3a]">Full year</p>
        <h1 className="mt-1 text-2xl font-extrabold text-neutral-900">Year overview</h1>
        <p className="mt-1 max-w-2xl text-sm text-neutral-500">
          Your own year is first. The team overhead is on this page, under your numbers.
        </p>
      </div>

      {mine && mineId ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold text-neutral-900">Your year</h2>
            <a
              href={`/api/year/record?year=${year}`}
              className="inline-flex items-center rounded-full bg-[#7b1e3a] px-4 py-2 text-sm font-semibold text-white"
            >
              Download official PDF
            </a>
          </div>
          <YearBoard
            overview={mine}
            years={years}
            showMoney
            showPeople={false}
            showPicker={false}
          />
        </div>
      ) : null}

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-neutral-900">Team overhead</h2>
          {showTeamMoney ? (
            <Link
              href={`/year/summary?year=${year}`}
              className="inline-flex items-center rounded-full border border-[#7b1e3a] px-4 py-2 text-sm font-semibold text-[#7b1e3a]"
            >
              Team summary PDF
            </Link>
          ) : null}
        </div>
        <YearBoard overview={team} years={years} showMoney={showTeamMoney} showPeople />
      </div>
    </div>
  );
}
