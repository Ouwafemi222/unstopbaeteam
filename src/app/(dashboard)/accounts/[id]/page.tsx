import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AccountStatusBadge, SellerLevelBadge } from "@/components/shared/status-badges";
import { formatDate, formatDateTime, getMessageServiceLabel } from "@/lib/utils";
import { Edit, User, Archive } from "lucide-react";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function AccountDetailPage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: account } = await supabase
    .from("fiverr_accounts")
    .select("*, team_member:team_members(id, full_name), country:countries(name, flag_emoji, code)")
    .eq("id", id)
    .single();

  if (!account || account.status === "reserved") notFound();

  const [{ data: notes }, { data: messages }, { data: activity }] = await Promise.all([
    supabase.from("account_notes").select("*, profile:profiles(full_name)").eq("account_id", id).order("created_at", { ascending: false }),
    supabase.from("messages").select("*, service:services(name)").eq("fiverr_account_id", id).order("received_date", { ascending: false }).limit(10),
    supabase.from("activity_logs").select("*, profile:profiles(full_name)").eq("entity_id", id).order("created_at", { ascending: false }).limit(15),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-2xl font-bold text-neutral-900">{account.username}</h1>
            <AccountStatusBadge status={account.status} />
            <SellerLevelBadge level={account.seller_level} />
          </div>
          {account.display_name && <p className="text-neutral-500">{account.display_name}</p>}
          <Link href={`/team-members/${(account.team_member as { id: string }).id}`} className="text-sm text-brand-green hover:underline mt-1 inline-block">
            {(account.team_member as { full_name: string }).full_name}
          </Link>
        </div>
        <div className="flex gap-2">
          <Link href={`/team-members/${(account.team_member as { id: string }).id}`}>
            <Button variant="outline" size="sm"><User className="h-4 w-4" /> View Member</Button>
          </Link>
          <Link href={`/accounts/${id}/edit`}>
            <Button variant="outline" size="sm"><Edit className="h-4 w-4" /> Edit</Button>
          </Link>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Account Details</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between gap-4"><span className="text-neutral-500">Seller level</span><span className="text-right"><SellerLevelBadge level={account.seller_level} /></span></div>
            <div className="flex justify-between gap-4"><span className="text-neutral-500">Service</span><span className="text-right">{account.written_service ?? "—"}</span></div>
            <div className="flex justify-between"><span className="text-neutral-500">Email</span><span>{account.email ?? "—"}</span></div>
            <div className="flex justify-between"><span className="text-neutral-500">Phone</span><span>{account.phone ?? "—"}</span></div>
            <div className="flex justify-between"><span className="text-neutral-500">Country</span>
              <span>{(account.country as { flag_emoji: string; name: string })?.flag_emoji} {(account.country as { name: string })?.name ?? "—"}</span>
            </div>
            <div className="flex justify-between"><span className="text-neutral-500">Opening Date</span><span>{formatDate(account.opening_date)}</span></div>
            <div className="flex justify-between"><span className="text-neutral-500">Rate</span>
              <span>{account.rate_amount ? `${account.rate_currency} ${account.rate_amount}` : "—"}</span>
            </div>
            <div className="flex justify-between"><span className="text-neutral-500">Info Supplied By</span><span>{account.info_supplied_by ?? "—"}</span></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Proxy</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between gap-4"><span className="text-neutral-500">Host</span><span className="font-mono text-right">{account.proxy_host ?? "—"}</span></div>
            <div className="flex justify-between gap-4"><span className="text-neutral-500">Port</span><span className="font-mono">{account.proxy_port ?? "—"}</span></div>
            <div className="flex justify-between gap-4"><span className="text-neutral-500">Username</span><span className="text-right">{account.proxy_username ?? "—"}</span></div>
            <div className="flex justify-between gap-4"><span className="text-neutral-500">Code</span><span className="font-mono text-right">{account.proxy_code ?? "—"}</span></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Secret Question &amp; Answer</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <span className="text-neutral-500">Question</span>
              <p className="mt-1 font-medium text-neutral-900">{account.secret_question ?? "—"}</p>
            </div>
            <div>
              <span className="text-neutral-500">Answer</span>
              <p className="mt-1 font-medium text-neutral-900">{account.secret_answer ?? "—"}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Verification</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between"><span className="text-neutral-500">Phone Verified</span>
              <Badge variant={account.phone_verified ? "success" : "neutral"}>{account.phone_verified ? "Yes" : "No"}</Badge>
            </div>
            <div className="flex justify-between"><span className="text-neutral-500">Email Verified</span>
              <Badge variant={account.email_verified ? "success" : "neutral"}>{account.email_verified ? "Yes" : "No"}</Badge>
            </div>
            <div className="flex justify-between"><span className="text-neutral-500">Verified At</span><span>{formatDateTime(account.verification_completed_at)}</span></div>
            {account.verification_code && (
              <div className="flex justify-between"><span className="text-neutral-500">Verification Code</span><span className="font-mono font-medium">{account.verification_code}</span></div>
            )}
            {(account.verification_screenshot_paths?.length ?? 0) > 0 && (
              <div><span className="text-neutral-500">Screenshots</span><p className="mt-1">{account.verification_screenshot_paths.length} on file</p></div>
            )}
            {account.verification_notes && (
              <div><span className="text-neutral-500">Notes</span><p className="mt-1">{account.verification_notes}</p></div>
            )}
          </CardContent>
        </Card>

        {account.notes ? (
          <Card>
            <CardHeader><CardTitle className="text-base">Notes</CardTitle></CardHeader>
            <CardContent><p className="text-sm text-neutral-600">{account.notes}</p></CardContent>
          </Card>
        ) : (
          <div className="hidden md:block" />
        )}
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Recent Messages ({messages?.length ?? 0})</CardTitle></CardHeader>
        <CardContent>
          {messages?.length === 0 ? <p className="text-sm text-neutral-500">No messages for this account.</p> : (
            <div className="space-y-2">
              {messages?.map((m) => (
                <div key={m.id} className="flex justify-between text-sm p-2 rounded hover:bg-neutral-50">
                  <span>{getMessageServiceLabel(m)}</span>
                  <span className="text-neutral-400">{formatDate(m.received_date)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Activity Timeline</CardTitle></CardHeader>
        <CardContent>
          {activity?.length === 0 ? <p className="text-sm text-neutral-500">No activity yet.</p> : (
            <div className="space-y-2">
              {activity?.map((log) => (
                <div key={log.id} className="flex items-center gap-3 text-sm p-2">
                  <Badge variant="neutral">{log.action}</Badge>
                  <span>{log.entity_label}</span>
                  <span className="text-neutral-400 ml-auto">{formatDateTime(log.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="text-xs text-neutral-400">
        Created {formatDateTime(account.created_at)} · Last updated {formatDateTime(account.updated_at)}
      </div>
    </div>
  );
}
