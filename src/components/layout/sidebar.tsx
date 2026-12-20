"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Briefcase,
  MessageSquare,
  MessageCircle,
  Eye,
  Wrench,
  TrendingUp,
  FileText,
  Search,
  Activity,
  Shield,
  Settings,
  User,
  UserCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Upload,
  Menu,
  X,
  Laptop,
  Smartphone,
  AlertTriangle,
  Target,
  HandCoins,
  ClipboardList,
  Trophy,
  Banknote,
  UserPlus,
  UserX,
  Archive,
  BookOpen,
  ClipboardPen,
  Mail,
  Gift,
  Star,
  Phone,
  CalendarRange,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { LogoutArtIcon, NavArt } from "@/components/layout/nav-illustrations";
import { useChatUnread } from "@/components/chat/chat-unread";
import { useFriendRequests } from "@/components/chat/friend-requests";
import { Button } from "@/components/ui/button";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  permission?: string;
  /** Only visible to super admins */
  superOnly?: boolean;
  /** Also visible to team leaders when superOnly is set */
  teamLeader?: boolean;
  /** Match pathname exactly (no prefix match for children) */
  exact?: boolean;
};

type NavSection = {
  id: string;
  label: string;
  items: NavItem[];
};

const teamBlueprintNav: NavItem = {
  href: "/team-blueprint",
  label: "Team Blueprint",
  icon: BookOpen,
};

const weeklyEvaluationNav: NavItem = {
  href: "/weekly-evaluation",
  label: "Weekly Evaluation",
  icon: ClipboardPen,
};

const adminNavItems: NavItem[] = [
  { href: "/team-members", label: "All Team Members", icon: Users, permission: "team_members.view" },
  { href: "/removed-members", label: "Account removed", icon: UserX, superOnly: true },
  { href: "/accounts", label: "All Fiverr Accounts", icon: Briefcase, permission: "accounts.view" },
  { href: "/messages", label: "All Messages", icon: MessageSquare, permission: "messages.view" },
  { href: "/chat-oversight", label: "Chat oversight", icon: Eye, superOnly: true },
  { href: "/emails", label: "All Emails", icon: Mail, superOnly: true },
  { href: "/orders", label: "All Orders", icon: Trophy, permission: "messages.view" },
  { href: "/stars", label: "All Team 5 Stars", icon: Star },
  { href: "/services", label: "Services", icon: Wrench },
  { href: "/performance", label: "Monthly Performance", icon: TrendingUp, permission: "reports.view" },
  { href: "/weekly-activity", label: "Weekly Activity", icon: ClipboardList, permission: "reports.view" },
  { href: "/incentives", label: "Incentives", icon: Gift, superOnly: true, teamLeader: true },
  { href: "/money", label: "Money Made", icon: Banknote, superOnly: true },
  { href: "/year/summary", label: "Team year summary", icon: FileText, superOnly: true },
  { href: "/reserved-accounts", label: "Reserved Accounts", icon: Archive, superOnly: true },
  { href: "/reports", label: "Reports", icon: FileText, permission: "reports.view" },
  { href: "/fines", label: "Fines & Debts", icon: AlertTriangle, permission: "team_members.view" },
  { href: "/search", label: "Search", icon: Search },
  { href: "/import", label: "Import Accounts", icon: Upload, permission: "accounts.import" },
  { href: "/activity", label: "Activity", icon: Activity, permission: "activity.view" },
  { href: "/users", label: "Users & Roles", icon: Shield, permission: "users.view" },
  { href: "/settings", label: "Settings", icon: Settings, permission: "settings.manage" },
];

function personalWorkspaceItems(teamMemberId: string): NavItem[] {
  const items: NavItem[] = [
    { href: "/team-chat", label: "Chat", icon: MessageCircle },
    { href: "/year", label: "Year overview", icon: CalendarRange },
    { href: "/team-blueprint", label: "Team Blueprint", icon: BookOpen },
    weeklyEvaluationNav,
    { href: "/phone-numbers", label: "Phone number", icon: Phone },
    { href: "/my-accounts", label: "My Fiverr Accounts", icon: Briefcase },
    { href: "/level-accounts", label: "Level account", icon: Trophy },
    { href: "/my-messages", label: "My Messages", icon: MessageSquare },
    { href: "/my-emails", label: "My Emails", icon: Mail },
    { href: "/my-orders", label: "My Orders", icon: Trophy },
    { href: "/my-stars", label: "My 5 Stars", icon: Star },
    { href: "/stars", label: "All Team 5 Stars", icon: Star },
    { href: "/my-prospects", label: "My Prospects", icon: UserPlus },
    { href: "/my-fines", label: "My Fines", icon: AlertTriangle },
    { href: "/team-fines", label: "Team Fines", icon: Users },
    { href: "/my-debts", label: "My Debt", icon: HandCoins },
    { href: "/my-monthly-plan", label: "Monthly Goals", icon: Target },
    { href: "/my-team", label: "My Team", icon: Users },
    {
      href: `/team-members/${teamMemberId}`,
      label: "My Profile",
      icon: UserCircle,
      exact: true,
    },
  ];
  return items;
}

const memberNavItems = (teamMemberId: string): NavItem[] => [
  { href: "/dashboard", label: "My Dashboard", icon: LayoutDashboard },
  { href: "/team-blueprint", label: "Team Blueprint", icon: BookOpen },
  ...personalWorkspaceItems(teamMemberId).filter((item) => item.href !== "/team-blueprint"),
  { href: "/profile", label: "Account Settings", icon: User },
];

function filterNavItem(
  item: NavItem,
  permissions: string[],
  isSuperAdmin: boolean,
  isTeamLeader: boolean
): boolean {
  if (item.superOnly) return Boolean(isSuperAdmin) || Boolean(item.teamLeader && isTeamLeader);
  const permission = item.permission;
  if (!permission) return true;
  return permissions.includes(permission) || permissions.some((p) => p.includes("super"));
}

function buildNavSections(
  teamMemberId: string | null | undefined,
  isScopedMember: boolean | undefined,
  permissions: string[],
  isSuperAdmin: boolean,
  isTeamLeader: boolean
): { dashboard: NavItem; sections: NavSection[]; account: NavItem } {
  if (isScopedMember && teamMemberId) {
    return {
      dashboard: { href: "/dashboard", label: "My Dashboard", icon: LayoutDashboard },
      sections: [],
      account: { href: "/profile", label: "Account Settings", icon: User },
    };
  }

  const dashboard: NavItem = { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard };
  const sections: NavSection[] = [];

  if (teamMemberId) {
    sections.push({
      id: "personal",
      label: "My workspace",
      items: personalWorkspaceItems(teamMemberId),
    });
  }

  let adminItems = adminNavItems.filter((item) =>
    filterNavItem(item, permissions, isSuperAdmin, isTeamLeader)
  );
  if (adminItems.length > 0) {
    if (!teamMemberId) {
      adminItems = [teamBlueprintNav, weeklyEvaluationNav, ...adminItems];
    }
    sections.push({
      id: "admin",
      label: "Team admin",
      items: adminItems,
    });
  } else if (!teamMemberId) {
    sections.push({
      id: "admin",
      label: "Team admin",
      items: [teamBlueprintNav, weeklyEvaluationNav],
    });
  }

  return {
    dashboard,
    sections,
    account: { href: "/profile", label: "Account Settings", icon: User },
  };
}

function flattenMemberNav(teamMemberId: string): NavItem[] {
  return memberNavItems(teamMemberId);
}

/** Pick the single best (longest) matching nav href so /team-members and /team-members/:id don't both highlight. */
function isNavActive(pathname: string, item: NavItem, allItems: NavItem[]): boolean {
  if (item.exact) {
    return pathname === item.href;
  }

  const candidates = allItems.filter((other) => {
    if (other.exact) return pathname === other.href;
    return pathname === other.href || pathname.startsWith(other.href + "/");
  });

  if (candidates.length === 0) return false;
  const best = [...candidates].sort((a, b) => b.href.length - a.href.length)[0];
  return best.href === item.href;
}

interface SidebarProps {
  permissions: string[];
  collapsed?: boolean;
  onToggle?: () => void;
  mobile?: boolean;
  onClose?: () => void;
  teamMemberId?: string | null;
  isScopedMember?: boolean;
  isSuperAdmin?: boolean;
  isTeamLeader?: boolean;
}

export function Sidebar({
  permissions,
  collapsed,
  onToggle,
  mobile,
  onClose,
  teamMemberId,
  isScopedMember,
  isSuperAdmin,
  isTeamLeader,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();
  const { total: chatUnread } = useChatUnread(teamMemberId);
  const { incoming } = useFriendRequests(Boolean(teamMemberId));
  const chatAttention = chatUnread + incoming.length;

  const permissionsKey = permissions.join("\0");

  const { dashboard, sections, account } = useMemo(
    () =>
      buildNavSections(
        teamMemberId,
        isScopedMember,
        permissions,
        Boolean(isSuperAdmin),
        Boolean(isTeamLeader)
      ),
    [teamMemberId, isScopedMember, permissionsKey, isSuperAdmin, isTeamLeader]
  );

  const flatItems = useMemo(
    (): NavItem[] =>
      isScopedMember && teamMemberId
        ? flattenMemberNav(teamMemberId)
        : [dashboard, ...sections.flatMap((s) => s.items), account],
    [isScopedMember, teamMemberId, dashboard, sections, account]
  );

  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});

  // Auto-expand the section that contains the current route (pathname only — avoids render loops).
  useEffect(() => {
    setOpenSections((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const section of sections) {
        const hasActive = section.items.some((item) =>
          isNavActive(pathname, item, flatItems)
        );
        if (hasActive && next[section.id] !== true) {
          next[section.id] = true;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sections/flatItems intentionally omitted
  }, [pathname]);

  function isSectionOpen(section: NavSection): boolean {
    if (openSections[section.id] !== undefined) {
      return openSections[section.id];
    }
    const hasActive = section.items.some((item) => isNavActive(pathname, item, flatItems));
    if (hasActive) return true;
    return section.id === "personal";
  }

  function toggleSection(sectionId: string) {
    const section = sections.find((s) => s.id === sectionId);
    if (!section) return;
    setOpenSections((prev) => {
      const currentlyOpen =
        prev[sectionId] ??
        (section.items.some((item) => isNavActive(pathname, item, flatItems)) ||
          section.id === "personal");
      return { ...prev, [sectionId]: !currentlyOpen };
    });
  }

  function renderLink(item: NavItem) {
    const isActive = isNavActive(pathname, item, flatItems);
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onClose}
        className={cn(
          "nav-chip flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium",
          isActive ? "nav-chip-active text-white" : "text-[#5c1228]/80 hover:text-[#5c1228]",
          collapsed && !mobile && "justify-center px-2"
        )}
        title={collapsed && !mobile ? item.label : undefined}
      >
        <span
          className={cn(
            "relative grid h-8 w-8 shrink-0 place-items-center rounded-lg",
            isActive ? "bg-white shadow-sm" : "bg-[#f6e8ec]"
          )}
        >
          <NavArt href={item.href} className="h-7 w-7" />
          {item.href === "/team-chat" && chatAttention > 0 ? (
            <span
              className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-orange px-1 text-[10px] font-bold text-white"
              title={incoming.length > 0 ? "Friend request" : "New messages"}
            >
              {chatAttention > 99 ? "99+" : chatAttention}
            </span>
          ) : null}
        </span>
        {(!collapsed || mobile) && <span>{item.label}</span>}
      </Link>
    );
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const content = (
    <div className="flex h-full flex-col bg-white">
      <div
        className={cn(
          "flex items-center gap-3 border-b border-[#7b1e3a]/15 px-4 py-4",
          collapsed && !mobile && "justify-center px-2"
        )}
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7b1e3a] shadow-md shadow-[#7b1e3a]/25">
          <div className="relative">
            <Laptop className="h-4 w-4 text-white" />
            <Smartphone className="absolute -bottom-1 -right-1 h-2.5 w-2.5 text-rose-200" />
          </div>
        </div>
        {(!collapsed || mobile) && (
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#5c1228] leading-tight tracking-wide">UNSTOPPABLE</p>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7b1e3a]">
              TEAM
            </p>
          </div>
        )}
        {mobile && (
          <Button variant="ghost" size="icon" className="ml-auto text-[#7b1e3a]" onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
        {isScopedMember && teamMemberId ? (
          flatItems.map((item) => renderLink(item))
        ) : (
          <>
            {renderLink(dashboard)}
            {sections.map((section) => {
              const open = isSectionOpen(section);

              if (collapsed && !mobile) {
                return (
                  <div key={section.id} className="space-y-0.5 pt-2">
                    {section.items.map((item) => renderLink(item))}
                  </div>
                );
              }

              return (
                <div key={section.id} className="nav-fold pt-2">
                  <button
                    type="button"
                    onClick={() => toggleSection(section.id)}
                    className="nav-fold-trigger flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left"
                    aria-expanded={open}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#7b1e3a]/70">
                      {section.label}
                    </span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 text-[#7b1e3a]/50 transition-transform duration-300",
                        open && "rotate-180"
                      )}
                    />
                  </button>
                  <div className={cn("nav-fold-panel", open && "is-open")}>
                    <div className="nav-fold-sheet space-y-1 p-1.5">
                      {section.items.map((item) => renderLink(item))}
                    </div>
                  </div>
                </div>
              );
            })}
            <div className="pt-3 border-t border-[#7b1e3a]/10 mt-3">{renderLink(account)}</div>
          </>
        )}
      </nav>

      <div className="border-t border-[#7b1e3a]/12 p-3 space-y-1 bg-[#faf8f9]">
        <button
          onClick={handleLogout}
          className={cn(
            "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#5c1228]/70 hover:bg-[#f6e8ec] hover:text-[#7b1e3a] transition-colors",
            collapsed && !mobile && "justify-center px-2"
          )}
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#f6e8ec]">
            <LogoutArtIcon className="h-7 w-7" />
          </span>
          {(!collapsed || mobile) && <span>Logout</span>}
        </button>
        {!mobile && onToggle && (
          <button
            onClick={onToggle}
            className="flex w-full items-center justify-center rounded-xl p-2 text-[#7b1e3a]/50 hover:bg-[#f6e8ec] hover:text-[#7b1e3a]"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>
    </div>
  );

  if (mobile) {
    return (
      <div className="fixed inset-0 z-50 lg:hidden">
        <div className="absolute inset-0 bg-[#2a0a14]/50" onClick={onClose} />
        <aside className="absolute left-0 top-0 h-full w-72 bg-white shadow-2xl border-r border-[#7b1e3a]/10">
          {content}
        </aside>
      </div>
    );
  }

  return (
    <aside
      className={cn(
        "sidebar-slab hidden lg:flex flex-col border-r border-[#7b1e3a]/12 bg-white transition-all duration-300",
        collapsed ? "w-[68px]" : "w-64"
      )}
    >
      {content}
    </aside>
  );
}

export function MobileMenuButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="ghost" size="icon" className="lg:hidden" onClick={onClick}>
      <Menu className="h-5 w-5" />
    </Button>
  );
}
