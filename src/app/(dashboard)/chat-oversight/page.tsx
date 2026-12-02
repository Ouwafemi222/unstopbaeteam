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

  const openChat = chats.find((chat) => chat.id === openId) ?? null;

  return (
    <div className="-m-4 flex h-[calc(100dvh-4rem)] flex-col overflow-hidden bg-[#faf8f9] lg:-m-6">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-neutral-200 bg-white px-4 py-3 lg:px-6">
        <h1 className="flex items-center gap-2 text-lg font-bold text-neutral-900">
          <Eye className="h-5 w-5 text-[#7b1e3a]" />
          Chat oversight
        </h1>
        <p className="text-xs font-semibold text-[#5c1228]">Deleted messages stay visible here.</p>
      </div>
      {!deletedReady ? (
        <div className="shrink-0 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
          Run the chat oversight SQL so deleted messages stay on record.
        </div>
      ) : null}
      <div className="grid min-h-0 flex-1 overflow-hidden lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="min-h-0 space-y-2 overflow-y-auto border-r border-neutral-200 bg-white p-3">
          {chats.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-neutral-200 px-4 py-6 text-sm text-neutral-500">No chats yet.</p>
          ) : (
            chats.map((chat) => {
              const open = chat.id === openId;
              return (
                <Link
                  key={chat.id}
                  href={`/chat-oversight?chat=${chat.id}`}
                  className={cn(
                    "block rounded-2xl border px-3 py-3",
                    open ? "border-[#7b1e3a] bg-[#f6e8ec]" : "border-neutral-200 bg-white hover:border-[#7b1e3a]"
                  )}
                >
                  <p className={cn("truncate text-sm font-semibold", open ? "text-[#7b1e3a]" : "text-neutral-900")}>
                    {names.get(chat.member_a) || "Member"}
                  </p>
                  <p className="truncate text-sm font-semibold text-neutral-900">{names.get(chat.member_b) || "Member"}</p>
                  <p className="mt-1 text-[11px] text-neutral-500">Started {lagos(chat.created_at)}</p>
                </Link>
              );
            })
          )}
        </aside>
        <section className="flex min-h-0 min-w-0 flex-col bg-white">
          {!openChat ? (
            <div className="flex flex-1 items-center justify-center px-6 text-center text-sm text-neutral-500">
              Choose a conversation. It opens here like a chat.
            </div>
          ) : (
            <>
              <div className="shrink-0 border-b border-neutral-100 px-4 py-3">
                <p className="font-semibold text-neutral-900">
                  {names.get(openChat.member_a) || "Member"} and {names.get(openChat.member_b) || "Member"}
                </p>
                <p className="mt-0.5 text-xs text-neutral-500">Started {lagos(openChat.created_at)}</p>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto bg-[#faf8f9]">
                <div className="flex min-h-full flex-col justify-end gap-3 px-4 py-4">
                  {messages.length === 0 ? (
                    <p className="py-10 text-center text-sm text-neutral-500">They have not sent a message yet.</p>
                  ) : (
                    messages.map((message) => {
                      const mine = message.sender_id === openChat.member_b;
                      const image = imagePath(message.body);
                      const sticker = message.body.startsWith("STICKER|https://") ? message.body.slice("STICKER|".length) : null;
                      const shot = pictures.get(message.id);
                      return (
                        <div key={message.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                          <div
                            className={cn(
                              "max-w-[75%] rounded-2xl px-3 py-2 text-sm",
                              mine ? "bg-[#7b1e3a] text-white" : "border border-neutral-200 bg-white text-neutral-800"
                            )}
                          >
                            <p className={cn("mb-1 text-[11px] font-semibold", mine ? "text-rose-100" : "text-[#7b1e3a]")}>
                              {names.get(message.sender_id) || "Member"}
                            </p>
                            {message.deleted_at ? (
                              <p className={cn("mb-1 text-[11px] font-semibold", mine ? "text-amber-200" : "text-amber-700")}>
                                Deleted. Original kept.
                              </p>
                            ) : null}
                            {image ? (
                              <>
                                {shot ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={shot} alt="Shared picture" className="max-h-64 max-w-full rounded-xl object-contain" />
                                ) : (
                                  <p>Picture</p>
                                )}
                                {image.caption ? <p className="mt-2 whitespace-pre-wrap break-words">{image.caption}</p> : null}
                              </>
                            ) : sticker ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={sticker} alt="Sticker" className="h-28 w-28 object-contain" />
                            ) : (
                              <p className="whitespace-pre-wrap break-words">{message.body}</p>
                            )}
                            <p className={cn("mt-1 text-[11px]", mine ? "text-rose-100" : "text-neutral-400")}>{lagos(message.created_at)}</p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
