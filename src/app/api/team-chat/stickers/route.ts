import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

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
  if (!me) return NextResponse.json({ stickers: [] });

  const key = process.env.STIPOP_API_KEY;
  if (!key) return NextResponse.json({ stickers: [], error: "missing_key" });

  const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 40) || "happy";
  const url = new URL("https://messenger.stipop.io/v1/search");
  url.searchParams.set("userId", me.id);
  url.searchParams.set("q", query);
  url.searchParams.set("lang", "en");
  url.searchParams.set("countryCode", "NG");
  url.searchParams.set("pageNumber", "1");
  url.searchParams.set("limit", "24");

  const response = await fetch(url, { headers: { apikey: key }, cache: "no-store" });
  const payload = (await response.json().catch(() => null)) as {
    body?: { stickerList?: { stickerId?: number; stickerImg?: string }[] };
  } | null;
  const stickers = (payload?.body?.stickerList ?? [])
    .map((sticker) => ({
      id: String(sticker.stickerId ?? sticker.stickerImg ?? ""),
      url: sticker.stickerImg ?? "",
    }))
    .filter((sticker) => sticker.url.startsWith("https://"));

  return NextResponse.json({ stickers });
}
