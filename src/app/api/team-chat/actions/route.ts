import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "attachments";
const UUID = /^[0-9a-f-]{36}$/i;
const IMAGE_PATH = /^chat-images\/([0-9a-f-]{36})\/\d+\.[a-z0-9]+$/i;
const SETUP = "Run the new chat menu SQL in Supabase, then try again.";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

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

function missingSchema(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return error.code === "42P01" || error.code === "42703" || error.code === "PGRST204" || error.code === "PGRST205" || /does not exist|schema cache|pinned_at|reply_to/i.test(error.message ?? "");
}

async function inChat(admin: Admin, meId: string, chatId: string) {
  const { data } = await admin.from("team_chats").select("member_a, member_b").eq("id", chatId).maybeSingle();
  if (!data) return false;
  return data.member_a === meId || data.member_b === meId;
}

async function extras(admin: Admin, meId: string, chatId: string) {
  const { data: rows, error } = await admin.from("team_chat_messages").select("id").eq("chat_id", chatId).limit(200);
  if (error) return { error, reactions: [], stars: [] as string[] };
  const ids = (rows ?? []).map((row) => row.id as string);
  if (ids.length === 0) return { error: null, reactions: [], stars: [] as string[] };
  const [reactionResult, starResult] = await Promise.all([
    admin.from("team_chat_reactions").select("message_id, member_id, emoji").in("message_id", ids),
    admin.from("team_chat_message_stars").select("message_id").eq("member_id", meId).in("message_id", ids),
  ]);
  if (missingSchema(reactionResult.error) || missingSchema(starResult.error)) {
    return { error: reactionResult.error || starResult.error, reactions: [], stars: [] as string[] };
  }
  return {
    error: reactionResult.error || starResult.error,
    reactions: reactionResult.data ?? [],
    stars: (starResult.data ?? []).map((row) => row.message_id as string),
  };
}

export async function GET(request: Request) {
  const me = await viewer();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const chatId = new URL(request.url).searchParams.get("chatId") ?? "";
  if (!UUID.test(chatId) || !(await inChat(me.admin, me.id, chatId))) {
    return NextResponse.json({ error: "Open the chat first" }, { status: 403 });
  }
  const loaded = await extras(me.admin, me.id, chatId);
  const { data: chat } = await me.admin.from("team_chats").select("member_a, member_b").eq("id", chatId).maybeSingle();
  const otherId = chat ? (chat.member_a === me.id ? chat.member_b : chat.member_a) : null;
  const read = otherId
    ? await me.admin.from("team_chat_reads").select("last_read_at").eq("chat_id", chatId).eq("member_id", otherId).maybeSingle()
    : { data: null };
  const theirReadAt = (read.data?.last_read_at as string | undefined) ?? null;
  if (missingSchema(loaded.error)) return NextResponse.json({ reactions: [], stars: [], ready: false, theirReadAt });
  if (loaded.error) return NextResponse.json({ error: loaded.error.message }, { status: 500 });
  return NextResponse.json({ reactions: loaded.reactions, stars: loaded.stars, ready: true, theirReadAt });
}

export async function POST(request: Request) {
  const me = await viewer();
  if (!me) return NextResponse.json({ error: "Sign in again" }, { status: 401 });
  const payload = (await request.json().catch(() => null)) as {
    action?: string;
    messageId?: string;
    chatId?: string;
    emoji?: string;
  } | null;
  const action = payload?.action ?? "";
  const messageId = payload?.messageId ?? "";
  if (!UUID.test(messageId)) return NextResponse.json({ error: "Choose a message" }, { status: 400 });

  const { data: message, error: messageError } = await me.admin
    .from("team_chat_messages")
    .select("id, chat_id, sender_id, body")
    .eq("id", messageId)
    .maybeSingle();
  if (messageError || !message) return NextResponse.json({ error: "That message is gone" }, { status: 404 });
  if (!(await inChat(me.admin, me.id, message.chat_id as string))) {
    return NextResponse.json({ error: "Open the chat first" }, { status: 403 });
  }

  if (action === "react") {
    const emoji = (payload?.emoji ?? "").trim();
    if (emoji.length < 1 || emoji.length > 16) return NextResponse.json({ error: "Choose a reaction" }, { status: 400 });
    const { data: current } = await me.admin
      .from("team_chat_reactions")
      .select("emoji")
      .eq("message_id", messageId)
      .eq("member_id", me.id)
      .maybeSingle();
    const write =
      current?.emoji === emoji
        ? await me.admin.from("team_chat_reactions").delete().eq("message_id", messageId).eq("member_id", me.id)
        : await me.admin.from("team_chat_reactions").upsert(
            { message_id: messageId, member_id: me.id, emoji },
            { onConflict: "message_id,member_id" }
          );
    if (missingSchema(write.error)) return NextResponse.json({ error: SETUP }, { status: 400 });
    if (write.error) return NextResponse.json({ error: write.error.message }, { status: 500 });
  } else if (action === "star") {
    const { data: current } = await me.admin
      .from("team_chat_message_stars")
      .select("message_id")
      .eq("message_id", messageId)
      .eq("member_id", me.id)
      .maybeSingle();
    const write = current
      ? await me.admin.from("team_chat_message_stars").delete().eq("message_id", messageId).eq("member_id", me.id)
      : await me.admin.from("team_chat_message_stars").insert({ message_id: messageId, member_id: me.id });
    if (missingSchema(write.error)) return NextResponse.json({ error: SETUP }, { status: 400 });
    if (write.error) return NextResponse.json({ error: write.error.message }, { status: 500 });
  } else if (action === "pin") {
    const { data: current, error: pinReadError } = await me.admin
      .from("team_chat_messages")
      .select("pinned_at")
      .eq("id", messageId)
      .maybeSingle();
    if (missingSchema(pinReadError)) return NextResponse.json({ error: SETUP }, { status: 400 });
    const write = await me.admin
      .from("team_chat_messages")
      .update({ pinned_at: current?.pinned_at ? null : new Date().toISOString() })
      .eq("id", messageId);
    if (missingSchema(write.error)) return NextResponse.json({ error: SETUP }, { status: 400 });
    if (write.error) return NextResponse.json({ error: write.error.message }, { status: 500 });
  } else if (action === "delete") {
    if (message.sender_id !== me.id) return NextResponse.json({ error: "You can delete your own messages" }, { status: 403 });
    const deletedAt = new Date().toISOString();
    const write = await me.admin.from("team_chat_messages").update({ deleted_at: deletedAt }).eq("id", messageId);
    if (missingSchema(write.error)) {
      return NextResponse.json({ error: "Run the chat oversight SQL so a deleted message stays on record." }, { status: 400 });
    }
    if (write.error) return NextResponse.json({ error: write.error.message }, { status: 500 });
    return NextResponse.json({ deleted: true, deletedAt });
  } else if (action === "report") {
    const write = await me.admin.from("team_chat_reports").insert({ message_id: messageId, reporter_id: me.id });
    if (missingSchema(write.error)) return NextResponse.json({ error: SETUP }, { status: 400 });
    if (write.error) return NextResponse.json({ error: write.error.message }, { status: 500 });
    return NextResponse.json({ reported: true });
  } else if (action === "forward") {
    const chatId = payload?.chatId ?? "";
    if (!UUID.test(chatId) || chatId === message.chat_id || !(await inChat(me.admin, me.id, chatId))) {
      return NextResponse.json({ error: "Choose a chat to forward to" }, { status: 400 });
    }
    let body = message.body as string;
    const removed = await me.admin.from("team_chat_messages").select("deleted_at").eq("id", messageId).maybeSingle();
    if (!missingSchema(removed.error) && removed.data?.deleted_at) {
      return NextResponse.json({ error: "That message was deleted" }, { status: 400 });
    }
    if (body.startsWith("IMAGE|")) {
      const rest = body.slice("IMAGE|".length);
      const breakAt = rest.indexOf("\n");
      const path = (breakAt === -1 ? rest : rest.slice(0, breakAt)).trim();
      const caption = breakAt === -1 ? "" : rest.slice(breakAt + 1);
      const match = IMAGE_PATH.exec(path);
      if (!match) return NextResponse.json({ error: "That picture cannot be forwarded" }, { status: 400 });
      const downloaded = await me.admin.storage.from(BUCKET).download(path);
      if (downloaded.error || !downloaded.data) return NextResponse.json({ error: "That picture cannot be forwarded" }, { status: 400 });
      const ext = path.split(".").pop() || "png";
      const nextPath = `chat-images/${chatId}/${Date.now()}.${ext}`;
      const uploaded = await me.admin.storage.from(BUCKET).upload(nextPath, Buffer.from(await downloaded.data.arrayBuffer()), {
        contentType: downloaded.data.type || "image/png",
        upsert: false,
      });
      if (uploaded.error) return NextResponse.json({ error: uploaded.error.message }, { status: 500 });
      body = caption.trim() ? `IMAGE|${nextPath}\n${caption}` : `IMAGE|${nextPath}`;
    }
    const inserted = await me.admin.from("team_chat_messages").insert({ chat_id: chatId, sender_id: me.id, body }).select("id").single();
    if (inserted.error) return NextResponse.json({ error: inserted.error.message }, { status: 500 });
    return NextResponse.json({ forwarded: true });
  } else {
    return NextResponse.json({ error: "Choose an action" }, { status: 400 });
  }

  const loaded = await extras(me.admin, me.id, message.chat_id as string);
  if (loaded.error && !missingSchema(loaded.error)) return NextResponse.json({ error: loaded.error.message }, { status: 500 });
  const { data: pinned } = await me.admin.from("team_chat_messages").select("id, pinned_at").eq("id", messageId).maybeSingle();
  return NextResponse.json({
    reactions: loaded.reactions,
    stars: loaded.stars,
    pinned: pinned ? { id: pinned.id, pinned_at: pinned.pinned_at ?? null } : null,
  });
}
