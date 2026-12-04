import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Trophy } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getUserScope } from "@/lib/auth/scope";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { shownAccountName } from "@/lib/accounts/hold";
import { memberIsRemoved } from "@/lib/members/visibility";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMemberImageUrl } from "@/lib/storage/member-uploads";
import { EvidencePreview } from "@/components/shared/evidence-preview";
import { OrderForm } from "@/components/orders/order-form";
import { OrderEditButton, type EditableOrder } from "@/components/orders/order-edit-button";

function orderEdit(order: {
  notes?: string | null;
  edit_note?: string | null;
  edited_at?: string | null;
}) {
  const written = (order.edit_note ?? "").trim();
  if (written || order.edited_at) return { edited: true, note: written };
  const notes = (order.notes ?? "").trim();
  if (notes.startsWith("EDITED|")) return { edited: true, note: notes.slice("EDITED|".length).trim() };
  return { edited: false, note: "" };
}

function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat(currency === "NGN" ? "en-NG" : "en-US", {
      style: "currency",
      currency,
    }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

export default async function OrdersAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const scope = await getUserScope();
  if (!scope) redirect("/login");
  if (scope.isScopedMember) redirect("/my-orders");

  const params = await searchParams;
  const showForm = params.new === "1";
  const superAdmin = scope.roleSlugs.includes("super_admin");
  const supabase = await createClient();

  const { data: orders } = await supabase
    .from("orders_received")
    .select(
      "*, team_member:team_members(id, full_name, access_removed_at), fiverr_account:fiverr_accounts(id, username, status)"
    )
    .order("received_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(80);

  const visibleOrders = (orders ?? []).filter(
    (order) => !memberIsRemoved(order.team_member as { access_removed_at?: string | null } | null)
  );
  const admin = createAdminClient();
  const shots = new Map<string, string>();
  await Promise.all(
    visibleOrders.map(async (order) => {
      const path = order.screenshot_path as string | null | undefined;
      if (!path) return;
      const url = (await getMemberImageUrl(supabase, path)) ?? (admin ? await getMemberImageUrl(admin, path) : null);
      if (url) shots.set(order.id, url);
    })
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-brand-orange">Team wins</p>
          <h1 className="text-2xl font-extrabold text-neutral-900 mt-1 flex items-center gap-2">
            <Trophy className="h-6 w-6 text-brand-orange" />
            Orders Received
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Every order feeds the weekly activity report and the live dashboard stream.
          </p>
        </div>
        <Link href={showForm ? "/orders" : "/orders?new=1"}>
          <Button variant={showForm ? "outline" : "default"} className="gap-2">
            <Plus className="h-4 w-4" />
            {showForm ? "Hide form" : "Record order"}
          </Button>
        </Link>
      </div>

      {showForm && (
        <div className="max-w-2xl">
          <OrderForm returnTo="/orders" />
        </div>
      )}

      <div className="rounded-2xl border bg-white overflow-hidden">
        <div className="responsive-table">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-neutral-500 bg-neutral-50">
                <th className="p-3 font-medium">Member</th>
                <th className="p-3 font-medium">Gig</th>
                <th className="p-3 font-medium">Account</th>
                <th className="p-3 font-medium">Amount</th>
                <th className="p-3 font-medium">Screenshot</th>
                <th className="p-3 font-medium">Date</th>
                {superAdmin ? <th className="p-3 font-medium">Edit</th> : null}
              </tr>
            </thead>
            <tbody>
              {visibleOrders.length === 0 ? (
                <tr>
                  <td colSpan={superAdmin ? 7 : 6} className="p-8 text-center text-neutral-500">
                    No orders recorded yet.
                  </td>
                </tr>
              ) : (
                visibleOrders.map((o) => {
                  const edit = orderEdit(o);
                  const memberName = (o.team_member as { full_name?: string } | null)?.full_name ?? "A member";
                  const editable: EditableOrder = {
                    id: o.id,
                    memberName,
                    orderAmount: o.order_amount,
                    currency: o.currency || "USD",
                    paymentSource: o.payment_source ?? null,
                    grossAmount: o.gross_amount ?? null,
                    feeAmount: o.fee_amount ?? null,
                    edited: edit.edited,
                    note: edit.note,
                  };
                  return (
                  <tr key={o.id} className="border-b hover:bg-neutral-50">
                    <td className="p-3 font-medium">
                      {memberName}
                    </td>
                    <td className="p-3">{o.gig_name ?? "—"}</td>
                    <td className="p-3 text-neutral-500">
                      {shownAccountName(o.fiverr_account as { username?: string; status?: string } | null)
                        ? `@${shownAccountName(o.fiverr_account as { username?: string; status?: string })}`
                        : "—"}
                    </td>
                    <td className="p-3 font-semibold text-brand-orange">
                      {o.order_amount != null
                        ? formatMoney(Number(o.order_amount), o.currency || "USD")
                        : "—"}
                      {edit.edited && edit.note ? (
                        <p className="mt-1 text-xs font-medium text-[#7b1e3a]">edited · {edit.note}</p>
                      ) : null}
                    </td>
                    <td className="p-3">
                      {shots.get(o.id) ? (
                        <EvidencePreview
                          src={shots.get(o.id) as string}
                          alt="Order screenshot"
                          className="h-14 w-20 rounded-lg object-cover"
                        />
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="p-3 text-neutral-500">{formatDate(o.received_date)}</td>
                    {superAdmin ? (
                      <td className="p-3">
                        <OrderEditButton order={editable} />
                      </td>
                    ) : null}
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
