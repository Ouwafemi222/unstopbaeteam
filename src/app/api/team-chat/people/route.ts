import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: me } = await supabase
    .from("team_members")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!me) return NextResponse.json({ people: [] });

  const query = new URL(request.url).searchParams.get("q")?.trim().replace(/[%_,]/g, "") ?? "";
  if (query.length < 2) return NextResponse.json({ people: [] });

  const db = createAdminClient() ?? supabase;
  const { data, error } = await db
    .from("team_members")
    .select("id, full_name, preferred_name")
    .is("access_removed_at", null)
    .neq("id", me.id)
    .or(`full_name.ilike.%${query}%,preferred_name.ilike.%${query}%`)
    .order("full_name")
    .limit(8);

  if (error) return NextResponse.json({ people: [], error: error.message });

  return NextResponse.json({
    people: (data ?? []).map((row) => ({
      id: row.id as string,
      name: (row.preferred_name || row.full_name) as string,
    })),
  });
}
