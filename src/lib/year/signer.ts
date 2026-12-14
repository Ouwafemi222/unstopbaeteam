import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function signerName() {
  const admin = createAdminClient();
  const db = admin ?? (await createClient());
  const { data: role } = await db.from("roles").select("id").eq("slug", "super_admin").maybeSingle();
  if (!role?.id) return "Super Admin";
  const { data: link } = await db.from("user_roles").select("user_id").eq("role_id", role.id).limit(1).maybeSingle();
  const userId = link?.user_id as string | undefined;
  if (!userId) return "Super Admin";
  const { data: member } = await db
    .from("team_members")
    .select("full_name, preferred_name")
    .eq("user_id", userId)
    .is("access_removed_at", null)
    .maybeSingle();
  const named = member?.preferred_name || member?.full_name;
  if (named) return named;
  const { data: profile } = await db.from("profiles").select("full_name, preferred_name").eq("id", userId).maybeSingle();
  return profile?.preferred_name || profile?.full_name || "Super Admin";
}
