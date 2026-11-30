import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const EDITED_NOTE = "EDITED|";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: isAdmin } = await supabase.rpc("is_super_admin");
  if (!isAdmin) return NextResponse.json({ error: "Super Admin only" }, { status: 403 });

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Order editing is not available right now" }, { status: 503 });
  }

  const body = await request.json().catch(() => ({}));
  const amount = Number(body.amount);
  const note = typeof body.note === "string" ? body.note.trim() : "";
  if (!Number.isFinite(amount) || amount < 0) {
    return NextResponse.json({ error: "Enter the amount that should count" }, { status: 400 });
  }
  if (!note) {
    return NextResponse.json({ error: "Write the note that should show under Top earner" }, { status: 400 });
  }

  const { data: existing, error: readError } = await admin
    .from("orders_received")
    .select("id, order_amount, gross_amount")
    .eq("id", id)
    .maybeSingle();
  if (readError) return NextResponse.json({ error: readError.message }, { status: 500 });
  if (!existing) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  const now = new Date().toISOString();
  const payload = {
    order_amount: Math.round(amount * 100) / 100,
    gross_amount: existing.gross_amount ?? existing.order_amount,
    edit_note: note.slice(0, 240),
    edited_at: now,
    edited_by: user.id,
    notes: `${EDITED_NOTE}${note.slice(0, 240)}`,
    updated_at: now,
  };

  let { error } = await admin.from("orders_received").update(payload).eq("id", id);
  if (error && /edit_note|edited_at|edited_by/i.test(error.message)) {
    const retry = await admin
      .from("orders_received")
      .update({
        order_amount: payload.order_amount,
        notes: payload.notes,
        updated_at: now,
      })
      .eq("id", id);
    error = retry.error;
  }
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true, amount: payload.order_amount, note: note.slice(0, 240) });
}
