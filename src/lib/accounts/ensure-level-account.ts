import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { fetchFiverrPublicProfile, type FiverrPublicProfile } from "@/lib/accounts/fiverr-profile";
import { usernameFromFiverrLink } from "@/lib/accounts/fiverr-link";
import { matchCountryFromHint } from "@/lib/countries/picker";
import type { SellerLevel } from "@/lib/accounts/seller-level";

type ScopeLike = {
  user: { id: string };
  teamMember: { id: string; full_name: string } | null;
  roleSlugs: string[];
};

export type EnsuredLevelAccount = {
  id: string;
  username: string;
  displayName: string | null;
  memberId: string;
  memberName: string;
  sellerLevel: string | null;
  created: boolean;
  profile: FiverrPublicProfile;
};

export async function ensureLevelAccount(options: {
  scope: ScopeLike;
  link: string;
  memberId?: string | null;
}): Promise<{ account?: EnsuredLevelAccount; error?: string; status?: number }> {
  const username = usernameFromFiverrLink(options.link);
  if (!username) {
    return { error: "Paste a Fiverr profile link, a manage gigs link, or the username.", status: 400 };
  }

  const canSeeAll = options.scope.roleSlugs.includes("super_admin");
  const supabase = await createClient();
  const admin = createAdminClient();
  const db = admin ?? supabase;
  const profile = await fetchFiverrPublicProfile(username);

  const { data: existingRows } = await db
    .from("fiverr_accounts")
    .select("id, username, display_name, team_member_id, seller_level, status, archived_at, team_member:team_members(full_name)")
    .ilike("username", username)
    .limit(5);

  const existing = (existingRows ?? []).find((row) => row.username.toLowerCase() === username) ?? existingRows?.[0] ?? null;
  if (existing) {
    if (existing.status === "reserved") {
      return { error: "That account is reserved. Open it from Reserved accounts first.", status: 400 };
    }
    const owns = options.scope.teamMember?.id === existing.team_member_id;
    if (!owns && !canSeeAll) {
      return { error: "That Fiverr account is already recorded for another member.", status: 403 };
    }
    const member = existing.team_member as { full_name?: string } | { full_name?: string }[] | null;
    const memberName = Array.isArray(member) ? member[0]?.full_name : member?.full_name;
    if (profile.lookupOk) {
      const changes: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (!existing.display_name && profile.displayName) changes.display_name = profile.displayName;
      if (profile.sellerLevel) changes.seller_level = profile.sellerLevel;
      if (profile.oneLiner) changes.written_service = profile.oneLiner;
      await db.from("fiverr_accounts").update(changes).eq("id", existing.id);
    }
    return {
      account: {
        id: existing.id,
        username: existing.username,
        displayName: existing.display_name || profile.displayName,
        memberId: existing.team_member_id,
        memberName: memberName || "Team member",
        sellerLevel: profile.sellerLevel || existing.seller_level,
        created: false,
        profile,
      },
    };
  }

  const ownerId = canSeeAll
    ? options.memberId || options.scope.teamMember?.id || null
    : options.scope.teamMember?.id || null;
  if (!ownerId) {
    return { error: "Choose the team member who owns this Fiverr account.", status: 400 };
  }
  if (!canSeeAll && ownerId !== options.scope.teamMember?.id) {
    return { error: "You can only add accounts you opened.", status: 403 };
  }

  const { data: owner } = await db.from("team_members").select("id, full_name").eq("id", ownerId).maybeSingle();
  if (!owner) return { error: "Team member not found.", status: 404 };

  let countryId: string | null = null;
  if (profile.countryName) {
    const { data: countries } = await db.from("countries").select("id, name, code, flag_emoji, is_active");
    countryId = matchCountryFromHint((countries ?? []) as { id: string; name: string; code: string; flag_emoji: string | null; is_active: boolean }[], null, profile.countryName)?.id ?? null;
  }

  const insert = {
    team_member_id: ownerId,
    username,
    display_name: profile.displayName,
    country_id: countryId,
    opening_date: profile.memberSince,
    status: "active",
    seller_level: (profile.sellerLevel ?? "new_seller") as SellerLevel,
    written_service: profile.oneLiner,
    notes: `Added from Fiverr link ${profile.profileUrl}`,
    verification_screenshot_paths: [],
    created_by: options.scope.user.id,
    updated_by: options.scope.user.id,
  };

  let { data: created, error } = await db.from("fiverr_accounts").insert(insert).select("id, username, display_name, team_member_id, seller_level").single();
  if (error?.message.toLowerCase().includes("seller_level")) {
    const { seller_level: _level, ...withoutLevel } = insert;
    const retry = await db.from("fiverr_accounts").insert(withoutLevel).select("id, username, display_name, team_member_id").single();
    created = retry.data ? { ...retry.data, seller_level: profile.sellerLevel ?? "new_seller" } : null;
    error = retry.error;
  }
  if (error || !created) {
    return { error: error?.message || "Could not add that Fiverr account.", status: 500 };
  }

  return {
    account: {
      id: created.id,
      username: created.username,
      displayName: created.display_name,
      memberId: created.team_member_id,
      memberName: owner.full_name,
      sellerLevel: created.seller_level,
      created: true,
      profile,
    },
  };
}
