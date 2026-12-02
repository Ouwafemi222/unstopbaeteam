import { NextResponse } from "next/server";
import { getUserScope } from "@/lib/auth/scope";
import { createAdminClient } from "@/lib/supabase/admin";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const scope = await getUserScope();
  if (!scope) return NextResponse.json({ error: "Sign in again" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { email?: string; memberId?: string } | null;
  const email = (body?.email ?? "").trim().toLowerCase();
  if (!EMAIL.test(email)) return NextResponse.json({ error: "Enter a valid email" }, { status: 400 });

  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Email change is not available right now" }, { status: 503 });

  const superAdmin = scope.roleSlugs.includes("super_admin");
  let targetUserId = scope.user.id;
  if (body?.memberId) {
    if (!superAdmin && body.memberId !== scope.teamMember?.id) {
      return NextResponse.json({ error: "Only a super admin can change someone else's email" }, { status: 403 });
    }
    const { data: member } = await admin.from("team_members").select("id, user_id").eq("id", body.memberId).maybeSingle();
    if (!member?.user_id) return NextResponse.json({ error: "This profile has no login yet" }, { status: 400 });
    targetUserId = member.user_id as string;
  }

  const { error } = await admin.auth.admin.updateUserById(targetUserId, {
    email,
    email_confirm: true,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await admin.from("team_members").update({ email }).eq("user_id", targetUserId);

  return NextResponse.json({
    email,
    message: "Email updated. The same login and roles stay on this account.",
  });
}
