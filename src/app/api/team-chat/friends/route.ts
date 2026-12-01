import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

function orderedPair(left: string, right: string) {
  return left < right
    ? { member_a: left, member_b: right }
    : { member_a: right, member_b: left };
}

async function memberForUser(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data } = await supabase
    .from("team_members")
    .select("id, full_name, preferred_name, user_id")
    .eq("user_id", userId)
    .maybeSingle();
  return data;
}

function displayName(row: { full_name?: string | null; preferred_name?: string | null }) {
  return row.preferred_name || row.full_name || "Teammate";
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const me = await memberForUser(supabase, user.id);
  if (!me) return NextResponse.json({ incoming: [], outgoing: [] });

  const db = createAdminClient() ?? supabase;
  const { data, error } = await db
    .from("team_friend_requests")
    .select("id, from_member_id, to_member_id, status")
    .or(`from_member_id.eq.${me.id},to_member_id.eq.${me.id}`)
    .eq("status", "pending");

  if (error) return NextResponse.json({ incoming: [], outgoing: [], error: error.message });

  const ids = [
    ...new Set(
      (data ?? []).flatMap((row) => [row.from_member_id as string, row.to_member_id as string])
    ),
  ].filter((id) => id !== me.id);
  const names = new Map<string, string>();
  if (ids.length > 0) {
    const { data: people } = await db
      .from("team_members")
      .select("id, full_name, preferred_name")
      .in("id", ids);
    for (const person of people ?? []) names.set(person.id as string, displayName(person));
  }

  const incoming = [];
  const outgoing = [];
  for (const row of data ?? []) {
    const fromId = row.from_member_id as string;
    const toId = row.to_member_id as string;
    if (toId === me.id) {
      incoming.push({ id: row.id as string, memberId: fromId, name: names.get(fromId) || "Teammate" });
    } else if (fromId === me.id) {
      outgoing.push({ id: row.id as string, memberId: toId, name: names.get(toId) || "Teammate" });
    }
  }

  return NextResponse.json({ incoming, outgoing });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const me = await memberForUser(supabase, user.id);
  if (!me) return NextResponse.json({ error: "No team profile" }, { status: 400 });

  const body = await request.json().catch(() => ({}));
  const action = body.action === "accept" || body.action === "decline" || body.action === "request" ? body.action : null;
  const memberId = typeof body.memberId === "string" ? body.memberId : "";
  if (!action || !memberId || memberId === me.id) {
    return NextResponse.json({ error: "Choose a teammate" }, { status: 400 });
  }

  const admin = createAdminClient();
  const db = admin ?? supabase;
  const { data: other } = await db
    .from("team_members")
    .select("id, full_name, preferred_name, user_id, sponsor_id, access_removed_at")
    .eq("id", memberId)
    .maybeSingle();
  if (!other || other.access_removed_at) {
    return NextResponse.json({ error: "That person is not on the team" }, { status: 404 });
  }

  if (action === "request") {
    const { data: existingRows } = await db
      .from("team_friend_requests")
      .select("id, status, from_member_id, to_member_id")
      .or(
        `and(from_member_id.eq.${me.id},to_member_id.eq.${memberId}),and(from_member_id.eq.${memberId},to_member_id.eq.${me.id})`
      );
    const existing = (existingRows ?? []).find((row) => row.status === "pending" || row.status === "accepted");

    if (existing?.status === "pending" && existing.from_member_id === me.id) {
      return NextResponse.json({ ok: true, pending: true });
    }
    if (existing?.status === "pending" && existing.to_member_id === me.id) {
      return NextResponse.json({ error: "They already sent you a request. Accept it." }, { status: 409 });
    }
    if (existing?.status === "accepted") {
      return NextResponse.json({ ok: true, accepted: true });
    }

    const { error } = await db.from("team_friend_requests").insert({
      from_member_id: me.id,
      to_member_id: memberId,
      status: "pending",
    });
    if (error && !/duplicate|unique/i.test(error.message)) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (other.user_id) {
      await db.from("user_notifications").insert({
        user_id: other.user_id,
        title: "Friend request",
        message: `${displayName(me)} sent you a friend request.`,
        link: "/team-chat",
      });
    }
    return NextResponse.json({ ok: true, pending: true, name: displayName(other) });
  }

  const { data: pending } = await db
    .from("team_friend_requests")
    .select("id, from_member_id, to_member_id, status")
    .eq("from_member_id", memberId)
    .eq("to_member_id", me.id)
    .eq("status", "pending")
    .maybeSingle();
  if (!pending) return NextResponse.json({ error: "No friend request to answer" }, { status: 404 });

  if (action === "decline") {
    await db.from("team_friend_requests").update({ status: "declined", responded_at: new Date().toISOString() }).eq("id", pending.id);
    return NextResponse.json({ ok: true, declined: true });
  }

  const { error: updateError } = await db
    .from("team_friend_requests")
    .update({ status: "accepted", responded_at: new Date().toISOString() })
    .eq("id", pending.id);
  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 });

  const pair = orderedPair(me.id, memberId);
  const { data: chat, error: chatError } = await db
    .from("team_chats")
    .upsert({ ...pair, created_by: me.id }, { onConflict: "member_a,member_b" })
    .select("id")
    .single();
  if (chatError || !chat) return NextResponse.json({ error: chatError?.message || "Could not open the chat" }, { status: 500 });

  const { data: requester } = await db
    .from("team_members")
    .select("user_id, full_name, preferred_name")
    .eq("id", memberId)
    .maybeSingle();
  if (requester?.user_id) {
    await db.from("user_notifications").insert({
      user_id: requester.user_id,
      title: "Friend request accepted",
      message: `${displayName(me)} accepted your friend request.`,
      link: "/team-chat",
    });
  }

  return NextResponse.json({
    ok: true,
    accepted: true,
    chatId: chat.id,
    name: displayName(requester ?? other),
  });
}
