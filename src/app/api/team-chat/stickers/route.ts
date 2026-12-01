import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const STIPOP = "https://messenger.stipop.io";

async function memberId() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const { data: me } = await supabase.from("team_members").select("id").eq("user_id", user.id).maybeSingle();
  if (!me) return { error: NextResponse.json({ stickers: [] }) };
  const key = process.env.STIPOP_API_KEY;
  if (!key) return { error: NextResponse.json({ stickers: [], error: "missing_key" }) };
  return { meId: me.id as string, key };
}

function sized(url: string) {
  if (!url.startsWith("https://")) return "";
  if (/[?&]d=/.test(url)) return url;
  return `${url}${url.includes("?") ? "&" : "?"}d=300x300`;
}

export async function GET(request: Request) {
  const auth = await memberId();
  if ("error" in auth && auth.error) return auth.error;

  const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 40) || "happy";
  const url = new URL(`${STIPOP}/v1/search`);
  url.searchParams.set("userId", auth.meId as string);
  url.searchParams.set("q", query);
  url.searchParams.set("lang", "en");
  url.searchParams.set("countryCode", "NG");
  url.searchParams.set("pageNumber", "1");
  url.searchParams.set("limit", "24");

  const response = await fetch(url, { headers: { apikey: auth.key as string }, cache: "no-store" });
  const payload = (await response.json().catch(() => null)) as {
    header?: { code?: string };
    body?: { stickerList?: { stickerId?: number; stickerImg?: string }[] };
  } | null;
  const code = payload?.header?.code;
  if (!response.ok || (code && code !== "0000")) {
    return NextResponse.json({ stickers: [], error: code === "9000" ? "bad_key" : "stipop" });
  }

  const stickers = (payload?.body?.stickerList ?? [])
    .map((sticker) => ({
      id: String(sticker.stickerId ?? ""),
      url: sized(sticker.stickerImg ?? ""),
    }))
    .filter((sticker) => sticker.id && sticker.url.startsWith("https://"));

  return NextResponse.json({ stickers });
}

/** Tell Stipop a sticker was sent, so search can learn what this team uses. */
export async function POST(request: Request) {
  const auth = await memberId();
  if ("error" in auth && auth.error) return auth.error;

  const body = await request.json().catch(() => ({}));
  const stickerId = typeof body.stickerId === "string" ? body.stickerId.replace(/\D/g, "") : "";
  const query = typeof body.q === "string" ? body.q.trim().slice(0, 40) : "";
  if (!stickerId) return NextResponse.json({ error: "Missing sticker" }, { status: 400 });

  const url = new URL(`${STIPOP}/v1/analytics/send/${stickerId}`);
  url.searchParams.set("userId", auth.meId as string);
  url.searchParams.set("lang", "en");
  url.searchParams.set("countryCode", "NG");
  if (query) url.searchParams.set("q", query);

  const response = await fetch(url, { method: "POST", headers: { apikey: auth.key as string }, cache: "no-store" });
  if (!response.ok) return NextResponse.json({ ok: false });
  return NextResponse.json({ ok: true });
}
