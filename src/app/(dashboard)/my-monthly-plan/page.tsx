import { redirect } from "next/navigation";
import { getUserScope } from "@/lib/auth/scope";
import { MemberMonthlyPlanPanel } from "@/components/members/member-monthly-plan-panel";
import { MonthActualsBoard } from "@/components/year/month-actuals-board";
import { currentYearMonth } from "@/lib/utils/dates";

export default async function MyMonthlyPlanPage() {
  const scope = await getUserScope();
  if (!scope?.teamMember) redirect("/login");

  const member = scope.teamMember;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-8">
      <MonthActualsBoard teamMemberId={member.id} year={Number(currentYearMonth().slice(0, 4))} />
      <MemberMonthlyPlanPanel
        teamMemberId={member.id}
        memberName={member.full_name}
        variant="page"
      />
    </div>
  );
}
