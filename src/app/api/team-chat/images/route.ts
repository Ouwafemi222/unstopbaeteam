import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "attachments";
const ALLOWED = new Set(["jpg", "jpeg", "png", "webp", "gif"]);
const IMAGE_PATH = /^chat-images\/([0-9a-f-]{36})\/\d+\.[a-z0-9]+$/i;
const UUID = /^[0-9a-f-]{36}$/i;

async function viewer() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: me } = await supabase.from("team_members").select("id").eq("user_id", user.id).maybeSingle();
  if (!me) return null;
  const admin = createAdminClient();
  if (!admin) return null;
  return { id: me.id as string, admin };
}

async function inChat(admin: NonNullable<Awaited<ReturnType<typeof viewer>>>["admin"], meId: string, chatId: string) {
  const { data } = await admin.from("team_chats").select("member_a, member_b").eq("id", chatId).maybeSingle();
  if (!data) return false;
  return data.member_a === meId || data.member_b === meId;
}

export async function GET(request: Request) {
  const me = await viewer();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const path = new URL(request.url).searchParams.get("path") ?? "";
  const match = IMAGE_PATH.exec(path);
  if (!match) return NextResponse.json({ error: "That picture is not available" }, { status: 400 });
  if (!(await inChat(me.admin, me.id, match[1]))) {
    return NextResponse.json({ error: "That picture is not available" }, { status: 403 });
  }

  const { data } = await me.admin.storage.from(BUCKET).createSignedUrl(path, 60 * 60 * 24 * 7);
  return NextResponse.json({ url: data?.signedUrl ?? null });
}

export async function POST(request: Request) {
  const me = await viewer();
  if (!me) return NextResponse.json({ error: "Sign in again to send a picture" }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const chatId = typeof form?.get("chatId") === "string" ? String(form.get("chatId")) : "";
  const file = form?.get("file");
  if (!UUID.test(chatId) || !(file instanceof File)) {
    return NextResponse.json({ error: "Choose a picture" }, { status: 400 });
  }
  if (!(await inChat(me.admin, me.id, chatId))) {
    return NextResponse.json({ error: "Open the chat first" }, { status: 403 });
  }
  if (!file.type.startsWith("image/")) return NextResponse.json({ error: "Choose a picture" }, { status: 400 });
  if (file.size > 8 * 1024 * 1024) return NextResponse.json({ error: "Use a picture under 8 MB" }, { status: 400 });

  const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
  if (!ALLOWED.has(ext)) return NextResponse.json({ error: "Use a JPG, PNG, or WEBP picture" }, { status: 400 });

  const path = `chat-images/${chatId}/${Date.now()}.${ext}`;
  const { error } = await me.admin.storage.from(BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), {
    contentType: file.type || "image/png",
    upsert: false,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ path });
}
