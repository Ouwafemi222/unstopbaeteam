import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "attachments";
const ALLOWED = new Set(["jpg", "jpeg", "png", "webp", "gif"]);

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

function folder(memberId: string) {
  return `chat-wallpapers/${memberId}`;
}

async function currentShot(admin: NonNullable<Awaited<ReturnType<typeof viewer>>>["admin"], memberId: string) {
  const { data: files } = await admin.storage.from(BUCKET).list(folder(memberId));
  const picture = (files ?? [])
    .filter((file) => file.name && !file.name.startsWith("."))
    .sort((left, right) => (right.created_at ?? "").localeCompare(left.created_at ?? ""))[0];
  if (!picture) return null;
  const path = `${folder(memberId)}/${picture.name}`;
  const { data } = await admin.storage.from(BUCKET).createSignedUrl(path, 60 * 60 * 24 * 7);
  if (!data?.signedUrl) return null;
  return { path, url: data.signedUrl };
}

const UUID = /^[0-9a-f-]{36}$/i;

async function sharesChat(
  admin: NonNullable<Awaited<ReturnType<typeof viewer>>>["admin"],
  meId: string,
  otherId: string
) {
  const memberA = meId < otherId ? meId : otherId;
  const memberB = meId < otherId ? otherId : meId;
  const { data } = await admin.from("team_chats").select("id").eq("member_a", memberA).eq("member_b", memberB).maybeSingle();
  return Boolean(data);
}

export async function GET(request: Request) {
  const me = await viewer();
  if (!me) return NextResponse.json({ mine: null, theirs: null });

  const otherId = new URL(request.url).searchParams.get("memberId") ?? "";
  const mine = await currentShot(me.admin, me.id);
  if (!UUID.test(otherId) || otherId === me.id) return NextResponse.json({ mine, theirs: null });
  if (!(await sharesChat(me.admin, me.id, otherId))) return NextResponse.json({ mine, theirs: null });

  const theirs = await currentShot(me.admin, otherId);
  return NextResponse.json({ mine, theirs });
}

export async function POST(request: Request) {
  const me = await viewer();
  if (!me) return NextResponse.json({ error: "Sign in again to set a wallpaper" }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a picture" }, { status: 400 });
  if (!file.type.startsWith("image/")) return NextResponse.json({ error: "Choose a picture" }, { status: 400 });
  if (file.size > 5 * 1024 * 1024) return NextResponse.json({ error: "Use a picture under 5 MB" }, { status: 400 });

  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  if (!ALLOWED.has(ext)) return NextResponse.json({ error: "Use a JPG, PNG, or WEBP picture" }, { status: 400 });

  const { data: existing } = await me.admin.storage.from(BUCKET).list(folder(me.id));
  const oldPaths = (existing ?? [])
    .filter((item) => item.name && !item.name.startsWith("."))
    .map((item) => `${folder(me.id)}/${item.name}`);
  if (oldPaths.length > 0) await me.admin.storage.from(BUCKET).remove(oldPaths);

  const path = `${folder(me.id)}/wallpaper-${Date.now()}.${ext}`;
  const { error } = await me.admin.storage.from(BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), {
    contentType: file.type || "image/jpeg",
    upsert: true,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const shot = await currentShot(me.admin, me.id);
  if (!shot) return NextResponse.json({ error: "Could not open that wallpaper" }, { status: 500 });
  return NextResponse.json(shot);
}

export async function DELETE() {
  const me = await viewer();
  if (!me) return NextResponse.json({ error: "Sign in again" }, { status: 401 });
  const { data: existing } = await me.admin.storage.from(BUCKET).list(folder(me.id));
  const paths = (existing ?? [])
    .filter((item) => item.name && !item.name.startsWith("."))
    .map((item) => `${folder(me.id)}/${item.name}`);
  if (paths.length > 0) await me.admin.storage.from(BUCKET).remove(paths);
  return NextResponse.json({ url: null });
}
