import { Lock, MessageCircle } from "lucide-react";
import { redirect } from "next/navigation";
import { getUserScope } from "@/lib/auth/scope";
import { createClient } from "@/lib/supabase/server";
import { memberIsRemoved } from "@/lib/members/visibility";
import { TeamChatDesk, type ChatPerson, type ChatThread } from "@/components/chat/team-chat-desk";

function displayName(member: { full_name: string; preferred_name?: string | null }) {
  return member.preferred_name || member.full_name;
}

export default async function TeamChatPage({
  searchParams,
}: {
  searchParams: Promise<{ open?: string }>;
}) {
  const scope = await getUserScope();
  if (!scope) redirect("/login");
  const params = await searchParams;

  const member = scope.teamMember;
  if (!member) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <h1 className="text-xl font-bold text-neutral-900">No team profile linked</h1>
        <p className="mt-2 text-sm text-neutral-500">Your login needs a team member profile before you can chat.</p>
      </div>
    );
  }

  const supabase = await createClient();
  const [{ data: teamRows }, sponsorResult, chatResult] = await Promise.all([
    supabase
      .from("team_members")
      .select("id, full_name, preferred_name, access_removed_at")
      .eq("sponsor_id", member.id)
      .is("access_removed_at", null)
      .order("full_name"),
    member.sponsor_id
      ? supabase
          .from("team_members")
          .select("id, full_name, preferred_name, access_removed_at")
          .eq("id", member.sponsor_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("team_chats")
      .select("id, member_a, member_b")
      .or(`member_a.eq.${member.id},member_b.eq.${member.id}`),
  ]);

  const team: ChatPerson[] = (teamRows ?? []).map((row) => ({
    id: row.id,
    name: displayName(row),
    kind: "team",
  }));

  const sponsorRow = sponsorResult.data;
  const sponsor: ChatPerson | null =
    sponsorRow && !memberIsRemoved(sponsorRow) && sponsorRow.id !== member.id
      ? { id: sponsorRow.id, name: displayName(sponsorRow), kind: "sponsor" }
      : null;

  const chatRows = (chatResult.error ? [] : chatResult.data ?? []) as {
    id: string;
    member_a: string;
    member_b: string;
  }[];
  const known = new Map<string, string>([
    ...team.map((person) => [person.id, person.name] as const),
    ...(sponsor ? [[sponsor.id, sponsor.name] as const] : []),
  ]);
  const missing = [
    ...new Set(
      chatRows
        .map((row) => (row.member_a === member.id ? row.member_b : row.member_a))
        .filter((id) => !known.has(id))
    ),
  ];
  if (missing.length > 0) {
    const { data: names } = await supabase
      .from("team_members")
      .select("id, full_name, preferred_name, access_removed_at")
      .in("id", missing);
    for (const row of names ?? []) {
      if (memberIsRemoved(row)) continue;
      known.set(row.id, displayName(row));
    }
  }

  const initialChats: ChatThread[] = chatRows
    .map((row) => {
      const otherId = row.member_a === member.id ? row.member_b : row.member_a;
      const otherName = known.get(otherId);
      if (!otherName) return null;
      return { id: row.id, otherId, otherName };
    })
    .filter((row): row is ChatThread => Boolean(row));

  const setupError = chatResult.error
    ? "The chat tables are not in the database yet."
    : null;

  return (
    <div className="-m-4 flex h-[calc(100dvh-4rem)] flex-col overflow-hidden lg:-m-6">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-neutral-200 bg-white px-4 py-3 lg:px-6">
        <h1 className="flex items-center gap-2 text-lg font-bold text-neutral-900">
          <MessageCircle className="h-5 w-5 text-[#7b1e3a]" />
          Chat
        </h1>
        <p className="flex items-center gap-1.5 text-xs font-semibold text-[#5c1228]">
          <Lock className="h-3.5 w-3.5" />
          Encrypted. Only the two of you can see this chat.
        </p>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-3 lg:p-4">
      <TeamChatDesk
        meId={member.id}
        team={team}
        sponsor={sponsor}
        initialChats={initialChats}
        setupError={setupError}
        openChatId={params.open ?? null}
      />
      </div>
    </div>
  );
}
