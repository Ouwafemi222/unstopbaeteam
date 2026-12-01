import { Star } from "lucide-react";
import { redirect } from "next/navigation";
import { getUserScope } from "@/lib/auth/scope";
import { FiveStarForm } from "@/components/incentives/five-star-form";
import { RecordPageShell } from "@/components/shared/record-page-shell";

export default async function MyStarsNewPage() {
  const scope = await getUserScope();
  if (!scope?.teamMember) redirect("/login");

  return (
    <RecordPageShell
      backHref="/my-stars"
      backLabel="Back to My 5 Stars"
      title="Record a star review"
      subtitle="Check the empty stars, then slide the bar for a point such as 4.7. The screenshot is still required."
      icon={Star}
      tone="account"
    >
      <FiveStarForm
        teamMemberId={scope.teamMember.id}
        memberName={scope.teamMember.preferred_name || scope.teamMember.full_name}
        returnTo="/my-stars"
      />
    </RecordPageShell>
  );
}
