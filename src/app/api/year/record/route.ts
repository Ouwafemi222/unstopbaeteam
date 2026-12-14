import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserScope } from "@/lib/auth/scope";
import { currentYearMonth } from "@/lib/utils/dates";
import { loadYearOverview } from "@/lib/year/overview";
import { buildOfficialYearPdf } from "@/lib/year/official-pdf";

async function signerName() {
  const admin = createAdminClient();
  const db = admin ?? (await createClient());
  const { data: role } = await db.from("roles").select("id").eq("slug", "super_admin").maybeSingle();
  if (!role?.id) return "Super Admin";
  const { data: link } = await db.from("user_roles").select("user_id").eq("role_id", role.id).limit(1).maybeSingle();
  const userId = link?.user_id as string | undefined;
  if (!userId) return "Super Admin";
  const { data: member } = await db
    .from("team_members")
    .select("full_name, preferred_name")
    .eq("user_id", userId)
    .is("access_removed_at", null)
    .maybeSingle();
  const named = member?.preferred_name || member?.full_name;
  if (named) return named;
  const { data: profile } = await db.from("profiles").select("full_name, preferred_name").eq("id", userId).maybeSingle();
  return profile?.preferred_name || profile?.full_name || "Super Admin";
}

export async function GET(request: NextRequest) {
  const scope = await getUserScope();
  if (!scope?.teamMember) {
    return NextResponse.json({ error: "Sign in as a team member to download this record." }, { status: 401 });
  }

  const now = Number(currentYearMonth().slice(0, 4));
  const requested = Number(request.nextUrl.searchParams.get("year"));
  const year = Number.isInteger(requested) && requested >= 2020 && requested <= now + 1 ? requested : now;
  const supabase = await createClient();
  const overview = await loadYearOverview(supabase, year, scope.teamMember.id);
  const memberName = scope.teamMember.preferred_name || scope.teamMember.full_name || "Team member";
  const signedBy = await signerName();
  const issuedOn = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  const pdf = buildOfficialYearPdf({
    overview,
    memberName,
    signerName: signedBy,
    issuedOn,
  });
  const filename = `UNSTOPPABLE-TEAM-${year}-official-record.pdf`;

  return new NextResponse(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
