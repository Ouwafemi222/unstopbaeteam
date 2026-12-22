import { NextResponse } from "next/server";
import { getUserScope } from "@/lib/auth/scope";
import { ensureLevelAccount } from "@/lib/accounts/ensure-level-account";

export async function POST(request: Request) {
  const scope = await getUserScope();
  if (!scope?.user) {
    return NextResponse.json({ error: "Sign in to sync a Fiverr account." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { link?: unknown; memberId?: unknown } | null;
  const link = typeof body?.link === "string" ? body.link : "";
  const memberId = typeof body?.memberId === "string" ? body.memberId : null;
  const result = await ensureLevelAccount({ scope, link, memberId });
  if (!result.account) {
    return NextResponse.json({ error: result.error || "Could not sync that account." }, { status: result.status ?? 400 });
  }

  return NextResponse.json({
    ok: true,
    created: result.account.created,
    account: {
      id: result.account.id,
      username: result.account.username,
      displayName: result.account.displayName,
      memberId: result.account.memberId,
      memberName: result.account.memberName,
      sellerLevel: result.account.sellerLevel,
    },
    profile: result.account.profile,
  });
}
