"use client";

import { useState, useEffect } from "react";
import { Sidebar, MobileMenuButton } from "./sidebar";
import { GlobalSearch } from "./global-search";
import { NotificationBell } from "./notification-bell";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { LocationBadge } from "@/components/shared/location-badge";
import { SuperAdminStar } from "@/components/shared/super-admin-star";
import { DailyPopups } from "@/components/celebrations/daily-popups";
import { FiveStarChamp } from "@/components/incentives/five-star-champ";
import { IncentiveEntryDrop } from "@/components/incentives/incentive-entry-drop";
import { FinePaymentRug } from "@/components/fines/fine-payment-rug";
import { TeamPresenceBeacon } from "@/components/chat/team-presence";
import { FriendRequestBanner } from "@/components/chat/friend-request-banner";
import type { Profile } from "@/types/database";
import { cn } from "@/lib/utils";

const BUCKET = "attachments";

interface AppShellProps {
  children: React.ReactNode;
  permissions: string[];
  profile: Profile | null;
  teamMemberId?: string | null;
  isScopedMember?: boolean;
  displayName?: string;
  isSuperAdmin?: boolean;
  isTeamLeader?: boolean;
}

export function AppShell({
  children,
  permissions,
  profile,
  teamMemberId,
  isScopedMember,
  displayName,
  isSuperAdmin,
  isTeamLeader,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const supabase = createClient();

  const initials = (displayName || profile?.full_name)
    ?.split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() ?? "UT";

  // Load avatar from storage when profile has an avatar_url
  useEffect(() => {
    async function loadAvatar() {
      if (!profile?.avatar_url) return;
      if (profile.avatar_url.startsWith("http")) {
        setAvatarUrl(profile.avatar_url);
        return;
      }
      const { data } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(profile.avatar_url, 3600);
      if (data?.signedUrl) setAvatarUrl(data.signedUrl);
    }
    loadAvatar();
  }, [profile?.avatar_url, supabase]);

  return (
    <div className={cn("flex h-screen bg-[#faf8f9]", isSuperAdmin && "shell-3d")}>
      <DailyPopups displayName={displayName} teamMemberId={teamMemberId ?? null} />
      <FiveStarChamp />
      <IncentiveEntryDrop teamMemberId={teamMemberId ?? null} />
      <FinePaymentRug />
      {teamMemberId ? <TeamPresenceBeacon memberId={teamMemberId} /> : null}
      {teamMemberId ? <FriendRequestBanner /> : null}
      <Sidebar
        permissions={permissions}
        collapsed={collapsed}
        onToggle={() => setCollapsed(!collapsed)}
        teamMemberId={teamMemberId}
        isScopedMember={isScopedMember}
        isSuperAdmin={isSuperAdmin}
        isTeamLeader={isTeamLeader}
      />
      {mobileOpen && (
        <Sidebar
          permissions={permissions}
          mobile
          onClose={() => setMobileOpen(false)}
          teamMemberId={teamMemberId}
          isScopedMember={isScopedMember}
          isSuperAdmin={isSuperAdmin}
          isTeamLeader={isTeamLeader}
        />
      )}

      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-16 items-center gap-4 border-b border-[#7b1e3a]/12 bg-white px-4 lg:px-6">
          <MobileMenuButton onClick={() => setMobileOpen(true)} />
          {!isScopedMember && <GlobalSearch className="flex-1 max-w-2xl" />}
          {isScopedMember && <div className="flex-1" />}
          <div className="flex items-center gap-3">
            <LocationBadge />
            <NotificationBell />
            <Link
              href="/profile"
              className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-[#f6e8ec] transition-colors group"
            >
              {/* Avatar */}
              <div className="relative h-9 w-9 shrink-0">
                {avatarUrl ? (
                  <Image
                    src={avatarUrl}
                    alt={displayName ?? "Profile"}
                    fill
                    className="rounded-full object-cover border-2 border-white shadow-sm ring-1 ring-[#7b1e3a]/20 group-hover:ring-[#7b1e3a]/40 transition"
                    sizes="36px"
                  />
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#7b1e3a] text-xs font-bold text-white border-2 border-white shadow-sm">
                    {initials}
                  </div>
                )}
                {isSuperAdmin && (
                  <span className="absolute -bottom-0.5 -right-0.5">
                    <SuperAdminStar size="sm" />
                  </span>
                )}
              </div>
              <div className="hidden md:block text-left">
                <p className="text-sm font-semibold text-[#5c1228] leading-tight">
                  {displayName || profile?.preferred_name || profile?.full_name || "User"}
                </p>
                <p className="text-xs leading-tight">
                  {isSuperAdmin ? (
                    <span className="inline-flex items-center gap-1 text-[#7b1e3a] font-semibold">
                      SA · Super Admin
                    </span>
                  ) : (
                    <span className="text-[#5c1228]/45">View profile</span>
                  )}
                </p>
              </div>
            </Link>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
