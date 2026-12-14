import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getUserScope } from "@/lib/auth/scope";
import { currentYearMonth } from "@/lib/utils/dates";
import { loadYearOverview } from "@/lib/year/overview";
import { buildTeamYearPdf } from "@/lib/year/team-pdf";
import { signerName } from "@/lib/year/signer";

export async function GET(request: NextRequest) {
  const scope = await getUserScope();
  if (!scope?.roleSlugs.includes("super_admin")) {
    return NextResponse.json({ error: "Only the super admin can download the team summary." }, { status: 401 });
  }

  const now = Number(currentYearMonth().slice(0, 4));
  const requested = Number(request.nextUrl.searchParams.get("year"));
  const year = Number.isInteger(requested) && requested >= 2020 && requested <= now + 1 ? requested : now;
  const supabase = await createClient();
  const overview = await loadYearOverview(supabase, year);
  const signedBy = await signerName();
  const issuedOn = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  const pdf = buildTeamYearPdf({ overview, signerName: signedBy, issuedOn });
  const filename = `UNSTOPPABLE-TEAM-${year}-team-summary.pdf`;

  return new NextResponse(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
