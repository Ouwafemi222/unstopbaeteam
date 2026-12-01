import Link from "next/link";
import { Plus, Star } from "lucide-react";
import { redirect } from "next/navigation";
import { getUserScope } from "@/lib/auth/scope";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMemberImageUrl } from "@/lib/storage/member-uploads";
import { Button } from "@/components/ui/button";
import { EvidencePreview } from "@/components/shared/evidence-preview";
import { StarScore } from "@/components/incentives/star-score";
import { displayStarRating, visibleStarNote } from "@/lib/incentives/star-rating";
import { memberIsRemoved } from "@/lib/members/visibility";
import { formatDate } from "@/lib/utils";
import type { FiveStarReview } from "@/types/database";

type TeamStar = FiveStarReview & {
  team_member?: {
    full_name: string;
    preferred_name?: string | null;
    access_removed_at?: string | null;
  } | null;
};

export default async function TeamStarsPage() {
  const scope = await getUserScope();
  if (!scope) redirect("/login");

  const supabase = await createClient();
  const admin = createAdminClient();
  const db = admin ?? supabase;
  const { data } = await db
    .from("five_star_reviews")
    .select("*, team_member:team_members(full_name, preferred_name, access_removed_at)")
    .order("received_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(120);

  const reviews = ((data ?? []) as TeamStar[]).filter((review) => !memberIsRemoved(review.team_member));
  const withShots = await Promise.all(
    reviews.map(async (review) => ({
      review,
      url:
        (await getMemberImageUrl(db, review.screenshot_path)) ??
        (admin && db !== admin ? await getMemberImageUrl(admin, review.screenshot_path) : null),
    }))
  );

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#7b1e3a]">Whole team</p>
          <h1 className="mt-1 text-2xl font-bold text-neutral-900">Team star reviews</h1>
          <p className="mt-1 text-neutral-500">
            Every star a teammate records shows here, from 5.0 down to a point such as 4.7.
          </p>
        </div>
        {scope.teamMember ? (
          <Link href="/my-stars/new">
            <Button>
              <Plus className="h-4 w-4" />
              Record stars
            </Button>
          </Link>
        ) : null}
      </div>

      {withShots.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-[#7b1e3a]/25 bg-[#f6e8ec]/40 px-6 py-16 text-center">
          <Star className="mx-auto mb-4 h-8 w-8 text-[#7b1e3a]" />
          <h2 className="text-lg font-semibold text-neutral-900">No star reviews yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-neutral-500">
            When someone checks their stars and saves the screenshot, it shows on this page for the team.
          </p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {withShots.map(({ review, url }) => {
            const member = review.team_member?.preferred_name || review.team_member?.full_name || "Team member";
            return (
              <li key={review.id} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
                {url ? (
                  <EvidencePreview
                    src={url}
                    alt={`${member} star review`}
                    className="h-48 w-full object-contain bg-neutral-50"
                  />
                ) : (
                  <div className="flex h-48 items-center justify-center bg-[#f6e8ec] px-4 text-center text-sm font-medium text-[#7b1e3a]">
                    Screenshot saved. The preview will show after the next refresh.
                  </div>
                )}
                <div className="space-y-3 p-4">
                  <div>
                    <p className="font-semibold text-neutral-900">{member}</p>
                    <p className="text-sm text-neutral-500">
                      {review.buyer_name || "Buyer"} · {formatDate(review.received_date)}
                    </p>
                  </div>
                  <StarScore value={displayStarRating(review)} size="sm" />
                  {review.gig_name ? <p className="text-sm text-neutral-700">{review.gig_name}</p> : null}
                  {visibleStarNote(review.note) ? (
                    <p className="text-sm text-neutral-500">{visibleStarNote(review.note)}</p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
