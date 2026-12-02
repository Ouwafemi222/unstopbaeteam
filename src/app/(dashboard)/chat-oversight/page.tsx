import Link from "next/link";
import { Eye } from "lucide-react";
import { redirect } from "next/navigation";
import { getUserScope } from "@/lib/auth/scope";
import { isSuperAdmin } from "@/lib/auth/permissions";
import { createAdminClient } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";

type ChatRow = {
  id: string;
  member_a: string;
  member_b: string;
  created_at: string;
};

type MessageRow = {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
  deleted_at?: string | null;
};

function lagos(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function imagePath(body: string) {
  if (!body.startsWith("IMAGE|")) return null;
  const rest = body.slice("IMAGE|".length);
  const breakAt = rest.indexOf("\n");
  const path = (breakAt === -1 ? rest : rest.slice(0, breakAt)).trim();
  const caption = breakAt === -1 ? "" : rest.slice(breakAt + 1).trim();
  if (!path.startsWith("chat-images/")) return null;
  return { path, caption };
}

export default async function ChatOversightPage({
  searchParams,
}: {
  searchParams: Promise<{ chat?: string }>;
}) {
  const scope = await getUserScope();
  if (!scope) redirect("/login");
  if (!(await isSuperAdmin())) redirect("/dashboard");

  const params = await searchParams;
  const admin = createAdminClient();
  if (!admin) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <h1 className="text-xl font-bold text-neutral-900">Chat oversight needs the server key</h1>
        <p className="mt-2 text-sm text-neutral-500">Add the Supabase service role key, then open this page again.</p>
      </div>
    );
  }

  const { data: chatRows } = await admin
    .from("team_chats")
    .select("id, member_a, member_b, created_at")
    .order("created_at", { ascending: false });
  const chats = (chatRows ?? []) as ChatRow[];
  const memberIds = [...new Set(chats.flatMap((chat) => [chat.member_a, chat.member_b]))];
  const { data: memberRows } = memberIds.length
    ? await admin.from("team_members").select("id, full_name, preferred_name").in("id", memberIds)
    : { data: [] };
  const names = new Map(
    (memberRows ?? []).map((member) => [member.id as string, (member.preferred_name as string | null) || (member.full_name as string)])
  );

  const openId = chats.some((chat) => chat.id === params.chat) ? params.chat ?? null : null;
  let messages: MessageRow[] = [];
  let deletedReady = true;
  if (openId) {
    const full = await admin
      .from("team_chat_messages")
      .select("id, sender_id, body, created_at, deleted_at")
      .eq("chat_id", openId)
      .order("created_at", { ascending: true })
      .limit(500);
    if (full.error) {
      deletedReady = false;
      const plain = await admin
        .from("team_chat_messages")
        .select("id, sender_id, body, created_at")
        .eq("chat_id", openId)
        .order("created_at", { ascending: true })
        .limit(500);
      messages = (plain.data ?? []) as MessageRow[];
    } else {
      messages = (full.data ?? []) as MessageRow[];
    }
  }

  const pictures = new Map<string, string>();
  await Promise.all(
    messages.map(async (message) => {
      const image = imagePath(message.body);
      if (!image) return;
      const { data } = await admin.storage.from("attachments").createSignedUrl(image.path, 60 * 60);
      if (data?.signedUrl) pictures.set(message.id, data.signedUrl);
    })
  );

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-[#7b1e3a]">Super admin</p>
        <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-neutral-900">
          <Eye className="h-6 w-6 text-[#7b1e3a]" />
          Chat oversight
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          Every conversation, who is in it, and when it started. A deleted message still shows here.
        </p>
      </div>

      {!deletedReady ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Run the chat oversight SQL so deleted messages stay on record. Until then, a delete removes the message for everyone.
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="max-h-[70vh] space-y-2 overflow-y-auto">
          {chats.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-neutral-200 px-4 py-6 text-sm text-neutral-500">
              No chats yet.
            </p>
          ) : (
            chats.map((chat) => {
              const open = chat.id === openId;
              return (
                <Link
                  key={chat.id}
                  href={`/chat-oversight?chat=${chat.id}`}
                  className={cn(
                    "block rounded-2xl border bg-white px-4 py-3",
                    open ? "border-[#7b1e3a]" : "border-neutral-200 hover:border-[#7b1e3a]"
                  )}
                >
                  <p className="text-sm font-semibold text-neutral-900">
                    {names.get(chat.member_a) || "Member"} and {names.get(chat.member_b) || "Member"}
                  </p>
                  <p className="mt-1 text-xs text-neutral-500">Started {lagos(chat.created_at)}</p>
                </Link>
              );
            })
          )}
        </aside>

        <section className="min-h-[50vh] rounded-3xl border border-neutral-200 bg-white p-4">
          {!openId ? (
            <p className="py-16 text-center text-sm text-neutral-500">Choose a conversation to read it.</p>
          ) : messages.length === 0 ? (
            <p className="py-16 text-center text-sm text-neutral-500">They have not sent a message yet.</p>
          ) : (
            <ul className="space-y-3">
              {messages.map((message) => {
                const image = imagePath(message.body);
                const sticker = message.body.startsWith("STICKER|https://") ? message.body.slice("STICKER|".length) : null;
                const shot = pictures.get(message.id);
                return (
                  <li
                    key={message.id}
                    className={cn(
                      "rounded-2xl border px-3 py-2",
                      message.deleted_at ? "border-amber-300 bg-amber-50" : "border-neutral-200"
                    )}
                  >
                    <p className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                      <span className="font-semibold text-neutral-800">{names.get(message.sender_id) || "Member"}</span>
                      <span>{lagos(message.created_at)}</span>
                      {message.deleted_at ? (
                        <span className="font-semibold text-amber-800">Deleted {lagos(message.deleted_at)}. Original kept.</span>
                      ) : null}
                    </p>
                    {image ? (
                      <div className="mt-2">
                        {shot ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={shot} alt="Shared picture" className="max-h-64 rounded-xl object-contain" />
                        ) : (
                          <p className="text-sm text-neutral-600">Picture</p>
                        )}
                        {image.caption ? <p className="mt-1 whitespace-pre-wrap text-sm text-neutral-800">{image.caption}</p> : null}
                      </div>
                    ) : sticker ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={sticker} alt="Sticker" className="mt-2 h-24 w-24 object-contain" />
                    ) : (
                      <p className="mt-1 whitespace-pre-wrap text-sm text-neutral-800">{message.body}</p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
