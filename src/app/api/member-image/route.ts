import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMemberImageUrl } from "@/lib/storage/member-uploads";

const STAR_PATH = /^five-stars\/[0-9a-f-]{36}\/\d+\.[a-z0-9]+$/i;

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const path = new URL(request.url).searchParams.get("path") ?? "";
  if (!STAR_PATH.test(path)) {
    return NextResponse.json({ error: "That screenshot is not available" }, { status: 400 });
  }

  const own = await getMemberImageUrl(supabase, path);
  if (own) return NextResponse.json({ url: own });

  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ url: null });
  const url = await getMemberImageUrl(admin, path);
  return NextResponse.json({ url });
}
