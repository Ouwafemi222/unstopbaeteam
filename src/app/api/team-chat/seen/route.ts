import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID = /^[0-9a-f-]{36}$/i;

async function viewer() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: me } = await supabase.from("team_members").select("id").eq("user_id", user.id).maybeSingle();
  if (!me) return null;
  return { id: me.id as string, db: createAdminClient() ?? supabase };
}

async function readSeen(db: NonNullable<Awaited<ReturnType<typeof viewer>>>["db"], memberId: string) {
  const member = await db.from("team_members").select("last_seen_at").eq("id", memberId).maybeSingle();
  const memberSeen = (member.data as { last_seen_at?: string | null } | null)?.last_seen_at;
  if (memberSeen) return memberSeen;

  const place = await db
    .from("member_presence_locations")
    .select("last_seen_at")
    .eq("team_member_id", memberId)
    .maybeSingle();
  return (place.data?.last_seen_at as string | null) ?? null;
}

export async function GET(request: Request) {
  const me = await viewer();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const memberId = new URL(request.url).searchParams.get("memberId") ?? "";
  if (!UUID.test(memberId)) return NextResponse.json({ at: null });

  const at = await readSeen(me.db, memberId);
  return NextResponse.json({ at });
}

export async function POST() {
  const me = await viewer();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const at = new Date().toISOString();
  const saved = await me.db.from("team_members").update({ last_seen_at: at }).eq("id", me.id);
  if (saved.error) {
    await me.db
      .from("member_presence_locations")
      .update({ last_seen_at: at, updated_at: at })
      .eq("team_member_id", me.id);
  }
  return NextResponse.json({ ok: true, at });
}
