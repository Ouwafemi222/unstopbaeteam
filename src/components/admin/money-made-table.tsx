import Link from "next/link";
import { formatMoney } from "@/lib/money/earnings";
import { formatDate } from "@/lib/utils";

export interface MoneyOrderLine {
  id: string;
  receivedDate: string;
  amount: number;
  currency: string;
  paymentSource: string | null;
  feeAmount: number;
  gigName: string | null;
}

export interface MoneyMemberRow {
  memberId: string;
  fullName: string;
  preferredName: string | null;
  isYou: boolean;
  netNgn: number;
  grossUsdLike: number;
  fees: number;
  fiverrNet: number;
  outsideNgn: number;
  weeksWithMoney: number;
  entries: MoneyOrderLine[];
}

export function MoneyMadeTable({ rows }: { rows: MoneyMemberRow[] }) {
  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-neutral-200 bg-white p-10 text-center text-sm text-neutral-500">
        No team members found.
      </div>
    );
  }

  return (
    <div className="responsive-table bg-white rounded-xl border shadow-sm overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-neutral-500 bg-neutral-50">
            <th className="p-3 font-medium">Member</th>
            <th className="p-3 font-medium text-right">Net (USD)</th>
            <th className="p-3 font-medium text-right">Fiverr net</th>
            <th className="p-3 font-medium text-right">Fees removed</th>
            <th className="p-3 font-medium text-right">Outside (USD)</th>
            <th className="p-3 font-medium text-right">Orders</th>
            <th className="p-3 font-medium">Breakdown</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.memberId} className="border-b hover:bg-neutral-50 align-top">
              <td className="p-3">
                <Link
                  href={`/team-members/${r.memberId}`}
                  className="font-medium text-neutral-900 hover:text-brand-green"
                >
                  {r.preferredName || r.fullName}
                </Link>
                {r.isYou && (
                  <span className="ml-2 text-[10px] font-bold uppercase tracking-wide text-brand-orange bg-brand-orange/10 px-1.5 py-0.5 rounded">
                    You
                  </span>
                )}
                {r.preferredName && (
                  <p className="text-xs text-neutral-400">{r.fullName}</p>
                )}
              </td>
              <td className="p-3 text-right font-semibold tabular-nums text-neutral-900">
                {formatMoney(r.netNgn)}
              </td>
              <td className="p-3 text-right tabular-nums text-neutral-700">
                {r.fiverrNet > 0 ? formatMoney(r.fiverrNet) : "—"}
              </td>
              <td className="p-3 text-right tabular-nums text-red-600">
                {r.fees > 0 ? `−${formatMoney(r.fees)}` : "—"}
              </td>
              <td className="p-3 text-right tabular-nums text-neutral-700">
                {r.outsideNgn > 0 ? formatMoney(r.outsideNgn) : "—"}
              </td>
              <td className="p-3 text-right tabular-nums">{r.weeksWithMoney}</td>
              <td className="p-3 text-xs text-neutral-500 max-w-[240px]">
                {r.entries.length === 0 ? (
                  <span className="text-neutral-400">No orders this month</span>
                ) : (
                  <ul className="space-y-1">
                    {r.entries.map((e) => (
                      <li key={e.id}>
                        {formatDate(e.receivedDate)}
                        {e.gigName ? ` · ${e.gigName}` : ""}:{" "}
                        {formatMoney(e.amount, e.currency || "USD")}
                        {e.paymentSource === "outside" ? " · outside" : " · Fiverr"}
                        {e.feeAmount > 0 ? ` · −${formatMoney(e.feeAmount, e.currency)} fee` : ""}
                      </li>
                    ))}
                  </ul>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
