"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { applyFiverrFee } from "@/lib/money/earnings";

export interface EditableOrder {
  id: string;
  memberName: string;
  orderAmount: number | null;
  currency: string;
  paymentSource: string | null;
  grossAmount: number | null;
  feeAmount: number | null;
  edited: boolean;
  note: string;
}

function money(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat(currency === "NGN" ? "en-NG" : "en-US", {
      style: "currency",
      currency,
    }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

function startingAmount(order: EditableOrder) {
  const amount = Number(order.orderAmount ?? 0);
  if (order.edited || order.paymentSource === "outside") return amount;
  const gross = Number(order.grossAmount ?? 0);
  const fee = Number(order.feeAmount ?? 0);
  if (fee > 0 && gross > 0) return Math.round((gross - fee) * 100) / 100;
  if (gross > 0 && amount > 0 && amount < gross) return amount;
  const base = gross > 0 ? gross : amount;
  return applyFiverrFee(base).net;
}

export function OrderEditButton({ order }: { order: EditableOrder }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [amount, setAmount] = useState(() => String(startingAmount(order)));
  const [note, setNote] = useState(order.note);

  const recorded = Number(order.orderAmount ?? 0);
  const currency = order.currency || "USD";

  async function save() {
    const next = Number(amount);
    if (!Number.isFinite(next) || next < 0) {
      toast.error("Enter the amount that should count");
      return;
    }
    if (!note.trim()) {
      toast.error("Write the note that should show under Top earner");
      return;
    }
    setSaving(true);
    const response = await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: next, note: note.trim() }),
    });
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    setSaving(false);
    if (!response.ok) {
      toast.error(body.error || "Could not save that order");
      return;
    }
    toast.success("Order updated. The note is on Top earner.");
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        Edit
      </Button>
      {open ? (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4"
          onClick={() => {
            if (!saving) setOpen(false);
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-order-title"
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"
            onClick={(event) => event.stopPropagation()}
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-[#7b1e3a]">Orders received</p>
            <h3 id="edit-order-title" className="mt-1 text-lg font-semibold text-neutral-900">
              Edit {order.memberName}&apos;s order
            </h3>
            <p className="mt-1 text-sm text-neutral-500">
              Recorded {money(recorded, currency)}
              {order.paymentSource === "outside" ? " outside Fiverr." : " on Fiverr. The 20% fee comes off unless you set the amount."}
            </p>
            <div className="mt-4 space-y-2">
              <Label htmlFor={`amount-${order.id}`}>Amount that counts</Label>
              <Input
                id={`amount-${order.id}`}
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
            </div>
            <div className="mt-4 space-y-2">
              <Label htmlFor={`note-${order.id}`}>Note</Label>
              <Textarea
                id={`note-${order.id}`}
                rows={3}
                value={note}
                placeholder="20% Fiverr fee taken off this order"
                onChange={(event) => setNote(event.target.value)}
              />
              <p className="text-xs text-neutral-500">This streams under Top earner, with edited at the front.</p>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={saving} onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Save
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
