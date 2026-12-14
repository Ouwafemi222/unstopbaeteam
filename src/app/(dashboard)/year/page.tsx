import { redirect } from "next/navigation";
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
  const teamWide = !scope.isScopedMember;
  const supabase = await createClient();
  const overview = await loadYearOverview(supabase, year, teamWide ? undefined : scope.teamMember?.id);
  const showMoney = scope.roleSlugs.includes("super_admin") || !teamWide;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-[#7b1e3a]">Full year</p>
        <h1 className="mt-1 text-2xl font-extrabold text-neutral-900">Year overview</h1>
        <p className="mt-1 max-w-2xl text-sm text-neutral-500">
          {teamWide
            ? "Every message, account, star, order, and email for the team, split by the month on the record, with a line for each person."
            : "Your messages, accounts, stars, orders, and emails, split by the month on each record."}
        </p>
      </div>
      <YearBoard overview={overview} years={years} showMoney={showMoney} showPeople={teamWide} />
    </div>
  );
}
