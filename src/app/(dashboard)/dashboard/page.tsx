import { createClient } from "@/lib/supabase/server";
import { getUserScope } from "@/lib/auth/scope";
import { getDateRange, startOfTodayLagosIso, currentYearMonth } from "@/lib/utils/dates";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, Briefcase, MessageSquare, AlertTriangle, TrendingUp } from "lucide-react";
import Link from "next/link";
import { formatDate, getMessageServiceLabel } from "@/lib/utils";
import { DashboardChartsLazy } from "@/components/dashboard/charts-lazy";
import { DateFilterBar } from "@/components/dashboard/date-filter-bar";
import { MemberDashboard } from "@/components/dashboard/member-dashboard";
import { AdminAddMemberCard } from "@/components/dashboard/admin-add-member-card";
import { AdminFineOnGroundCard } from "@/components/dashboard/admin-fine-on-ground-card";
import { AdminUnpaidFinesPanel } from "@/components/dashboard/admin-unpaid-fines-panel";
import { MemberMyFinesPanel } from "@/components/members/member-my-fines-panel";
import { AdminAccountActivityFeed } from "@/components/dashboard/admin-account-activity-feed";
import { AdminWelcomeHero } from "@/components/dashboard/admin-welcome-hero";
import { IncentiveBillboard } from "@/components/incentives/incentive-billboard";
import { AdminEvaluationPanel } from "@/components/weekly-evaluation/admin-evaluation-panel";
import { CurrencyRatesWidget } from "@/components/shared/currency-rates-widget";
import { LocationCard } from "@/components/shared/location-card";
import { fetchExchangeRates } from "@/lib/currency/fetch-rates";
import { presenceRowToGeoLocation } from "@/lib/geo/presence-to-location";
import { hasWeekActivity } from "@/lib/members/progress-metrics";
import { liveEventIsPublic, loadRemovedMemberIds, memberIsRemoved } from "@/lib/members/visibility";
import type { MemberWeeklyEarning, TeamLiveEvent } from "@/types/database";
import { Stage3D } from "@/components/layout/stage-3d";
import { BlenderViewport } from "@/components/layout/blender-viewport";
import { YearHead } from "@/components/year/year-head";
import { OnThisDay } from "@/components/year/on-this-day";
import { loadYearOverview } from "@/lib/year/overview";
import { loadOnThisDay } from "@/lib/year/on-this-day";

interface DashboardPageProps {
  searchParams: Promise<{ filter?: string }>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const scope = await getUserScope();
  if (!scope) return null;

  if (scope.isScopedMember && scope.teamMember) {
    const supabase = await createClient();
    const { data: sponsor } = scope.teamMember.sponsor_id
      ? await supabase.from("team_members").select("full_name").eq("id", scope.teamMember.sponsor_id).single()
      : { data: null };

    return (
      <MemberDashboard
        member={scope.teamMember}
        sponsorName={sponsor?.full_name}
        isSuperAdmin={scope.roleSlugs.includes("super_admin")}
      />
    );
  }

  const params = await searchParams;
  const filter = (params.filter as "today" | "this_week" | "this_month" | "last_month") || "this_month";
  const dateRange = getDateRange(filter);
  const user = scope.user;
  const supabase = await createClient();
  const todayStartIso = startOfTodayLagosIso();
  const yearMonth = currentYearMonth();

  const displayName =
    scope.teamMember?.preferred_name ||
    scope.teamMember?.full_name ||
    user?.profile?.preferred_name ||
    user?.profile?.full_name ||
    "there";

  const initialRatesPromise = fetchExchangeRates();
  const presencePromise =
    scope.teamMember?.id
      ? supabase
          .from("member_presence_locations")
          .select("city, region, country, country_code, flag, currency_code, timezone_name")
          .eq("team_member_id", scope.teamMember.id)
          .maybeSingle()
      : Promise.resolve({ data: null });

  const [
    initialRates,
    { data: presenceRow },
    { data: liveEventsRaw },
    { count: totalMembers },
    { count: totalAccounts },
    { count: accountsThisMonth },
    { count: accountsAddedToday },
    { data: todayAccounts },
    { data: recentAccounts },
    { data: recentMessages },
    { data: members },
    { data: messages },
    { data: accounts },
    { data: countries },
    { data: weeklyEarnings },
  ] = await Promise.all([
    initialRatesPromise,
    presencePromise,
    supabase
      .from("team_live_events")
      .select("id, kind, actor_name, summary, href, team_member_id, created_by, created_at")
      .order("created_at", { ascending: false })
      .limit(20),
    supabase.from("team_members").select("*", { count: "exact", head: true }).eq("status", "active").is("access_removed_at", null),
    supabase.from("fiverr_accounts").select("*", { count: "exact", head: true }).is("archived_at", null).neq("status", "reserved"),
    supabase.from("fiverr_accounts").select("*", { count: "exact", head: true })
      .is("archived_at", null)
      .neq("status", "reserved")
      .gte("opening_date", dateRange.from).lte("opening_date", dateRange.to),
    supabase
      .from("fiverr_accounts")
      .select("*", { count: "exact", head: true })
      .is("archived_at", null)
      .neq("status", "reserved")
      .gte("created_at", todayStartIso),
    supabase
      .from("fiverr_accounts")
      .select("id, username, status, created_at, opening_date, team_member:team_members(id, full_name, access_removed_at), country:countries(name, flag_emoji)")
      .is("archived_at", null)
      .neq("status", "reserved")
      .gte("created_at", todayStartIso)
      .order("created_at", { ascending: false })
      .limit(30),
    supabase
      .from("fiverr_accounts")
      .select("id, username, status, created_at, opening_date, team_member:team_members(id, full_name, access_removed_at), country:countries(name, flag_emoji)")
      .is("archived_at", null)
      .neq("status", "reserved")
      .order("created_at", { ascending: false })
      .limit(12),
    supabase.from("messages")
      .select("*, team_member:team_members(full_name, access_removed_at), service:services(name), fiverr_account:fiverr_accounts(username)")
      .order("received_date", { ascending: false }).limit(5),
    supabase.from("team_members").select("id, full_name").eq("status", "active").is("access_removed_at", null),
    supabase.from("messages").select("team_member_id, service_id, received_date")
      .gte("received_date", dateRange.from).lte("received_date", dateRange.to),
    supabase.from("fiverr_accounts").select("country_id, team_member_id").is("archived_at", null).neq("status", "reserved"),
    supabase.from("countries").select("id, name, flag_emoji"),
    supabase
      .from("member_weekly_earnings")
      .select("team_member_id, week_number, amount, prospects_count, office_prospects_count, contacts_count, personal_pv, group_pv, activities_done, skills_progress, year_month")
      .eq("year_month", yearMonth),
  ]);

  const activeMemberIds = new Set((members ?? []).map((member) => member.id));
  const publicMessages = (messages ?? []).filter((message) => activeMemberIds.has(message.team_member_id));
  const removedIds = await loadRemovedMemberIds(supabase);

  const memberMessageCounts = new Map<string, number>();
  publicMessages.forEach((m) => {
    memberMessageCounts.set(m.team_member_id, (memberMessageCounts.get(m.team_member_id) || 0) + 1);
  });

  const membersWithMessages = memberMessageCounts.size;
  const membersWithZero = (members?.length ?? 0) - membersWithMessages;

  const topMember = [...memberMessageCounts.entries()].sort((a, b) => b[1] - a[1])[0];
  const topMemberName = topMember ? members?.find((m) => m.id === topMember[0])?.full_name : null;

  const countryCounts = new Map<string, number>();
  accounts?.forEach((a) => {
    if (a.country_id) countryCounts.set(a.country_id, (countryCounts.get(a.country_id) || 0) + 1);
  });

  const weeklyList = (weeklyEarnings ?? []) as MemberWeeklyEarning[];
  const membersWithWeekly = new Set(
    weeklyList
      .filter((entry) => hasWeekActivity(entry) && activeMemberIds.has(entry.team_member_id))
      .map((e) => e.team_member_id)
  );
  const weeklySubmitted = membersWithWeekly.size;
  const weeklyMissing = Math.max(0, (members?.length ?? 0) - weeklySubmitted);

  const stats = [
    { label: "Total Team Members", value: totalMembers ?? 0, icon: Users, color: "text-brand-green" },
    { label: "Total Fiverr Accounts", value: totalAccounts ?? 0, icon: Briefcase, color: "text-brand-orange" },
    { label: "Accounts Added Today", value: accountsAddedToday ?? 0, icon: Briefcase, color: "text-emerald-600" },
    { label: "Accounts Opened (period)", value: accountsThisMonth ?? 0, icon: TrendingUp, color: "text-blue-600" },
    { label: "Messages This Period", value: publicMessages.length, icon: MessageSquare, color: "text-violet-600" },
    { label: "Members With Messages", value: membersWithMessages, icon: Users, color: "text-emerald-600" },
    { label: "Zero Messages", value: membersWithZero, icon: AlertTriangle, color: "text-red-500" },
  ];

  const zeroMessageMembers = members?.filter((m) => !memberMessageCounts.has(m.id)) ?? [];

  const initialLocation = presenceRow ? presenceRowToGeoLocation(presenceRow) : null;
  const initialLiveEvents = ((liveEventsRaw ?? []) as TeamLiveEvent[]).filter((event) =>
    liveEventIsPublic(event, removedIds)
  );
  const visibleRecentMessages = (recentMessages ?? []).filter(
    (msg) => !memberIsRemoved(msg.team_member as { access_removed_at?: string | null } | null)
  );
  const yearOverview = await loadYearOverview(supabase, Number(yearMonth.slice(0, 4)));
  const onThisDay = await loadOnThisDay(supabase, {
    showMoney: scope.roleSlugs.includes("super_admin"),
  });

  const dashboard = (
    <>
      <YearHead
        overview={yearOverview}
        title="The whole team"
        detail="Messages, accounts, stars, orders, and emails for this year, counted from the date on each record."
        href={`/year?year=${yearMonth.slice(0, 4)}`}
        showMoney={scope.roleSlugs.includes("super_admin")}
      />

      <OnThisDay day={onThisDay} />

      <IncentiveBillboard teamMemberId={scope.teamMember?.id} />

      <AdminWelcomeHero
        displayName={displayName}
        isSuperAdmin={scope.roleSlugs.includes("super_admin")}
        showPersonalFinesLink={!!scope.teamMember}
        yearMonth={yearMonth}
        totals={{
          members: totalMembers ?? 0,
          accounts: totalAccounts ?? 0,
          messagesThisPeriod: publicMessages.length,
          accountsToday: accountsAddedToday ?? 0,
          weeklySubmitted,
          weeklyMissing,
        }}
        filterSlot={<DateFilterBar current={filter} />}
        initialLiveEvents={initialLiveEvents}
      />

      {scope.roleSlugs.includes("super_admin") && <AdminEvaluationPanel />}

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <CurrencyRatesWidget
            variant="banner"
            initialRates={initialRates}
            ratesPrefetched
          />
        </div>
        <LocationCard initialLocation={initialLocation} />
      </div>

      <AdminAddMemberCard />

      <AdminFineOnGroundCard />

      <AdminUnpaidFinesPanel variant="dashboard" />

      {scope.teamMember && scope.roleSlugs.includes("super_admin") && (
        <div className="max-w-3xl">
          <MemberMyFinesPanel teamMemberId={scope.teamMember.id} variant="dashboard" />
        </div>
      )}

      <div>
        <div className="flex items-end justify-between gap-3 mb-3 px-0.5">
          <div>
            <h2 className="text-base font-semibold text-neutral-900">Period deep dive</h2>
            <p className="text-sm text-neutral-500">Extra counts for the selected filter</p>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          {stats.map((stat) => (
            <Card
              key={stat.label}
              className="tile-3d border-neutral-100/80 bg-gradient-to-b from-white to-neutral-50/80"
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-100">
                    <stat.icon className={`h-4.5 w-4.5 ${stat.color}`} />
                  </div>
                </div>
                <p className="text-2xl font-extrabold text-neutral-900 tabular-nums">{stat.value}</p>
                <p className="text-xs text-neutral-500 mt-1 leading-snug">{stat.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {(topMemberName || zeroMessageMembers.length > 0) && (
        <div className="grid md:grid-cols-2 gap-4">
          {topMemberName && (
            <Card className="tile-3d overflow-hidden border-brand-green/25 bg-gradient-to-br from-brand-green-light/40 via-white to-white">
              <CardContent className="p-5 flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-green text-white shadow-md shadow-brand-green/30">
                  <TrendingUp className="h-7 w-7" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-brand-green-dark">
                    Top performer
                  </p>
                  <p className="text-xl font-extrabold text-neutral-900 mt-0.5">{topMemberName}</p>
                  <p className="text-sm text-brand-green font-medium">{topMember?.[1]} messages this period</p>
                </div>
              </CardContent>
            </Card>
          )}
          {zeroMessageMembers.length > 0 && (
            <Card className="tile-3d overflow-hidden border-red-200 bg-gradient-to-br from-red-50 via-white to-white">
              <CardContent className="p-5">
                <div className="flex items-center gap-2 mb-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-100 text-red-600">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-bold text-red-700">Needs a nudge</p>
                    <p className="text-xs text-red-600/80">
                      {zeroMessageMembers.length} members with zero messages
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {zeroMessageMembers.map((m) => (
                    <Link key={m.id} href={`/team-members/${m.id}`}>
                      <Badge variant="danger">{m.full_name}</Badge>
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      <DashboardChartsLazy
        messages={publicMessages}
        members={members ?? []}
        countries={countries ?? []}
        countryCounts={Object.fromEntries(countryCounts)}
      />

      <AdminAccountActivityFeed
        todayAccounts={(todayAccounts as never) ?? []}
        recentAccounts={(recentAccounts as never) ?? []}
      />

      <Card className="tile-3d overflow-hidden border-brand-orange/20">
        <CardHeader className="bg-gradient-to-r from-brand-orange-light/50 to-white border-b border-brand-orange/10">
          <CardTitle className="text-base flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-brand-orange-dark" />
            Recent messages
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {visibleRecentMessages.length === 0 ? (
            <p className="text-sm text-neutral-500 p-5">No messages recorded yet.</p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {visibleRecentMessages.map((msg) => (
                <li
                  key={msg.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 hover:bg-brand-orange-light/20 transition-colors"
                >
                  <div>
                    <p className="font-semibold text-neutral-900">
                      {(msg.team_member as { full_name: string })?.full_name}
                    </p>
                    <p className="text-sm text-neutral-500">{getMessageServiceLabel(msg)}</p>
                  </div>
                  <p className="text-xs font-medium text-neutral-400 tabular-nums">
                    {formatDate(msg.received_date)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );

  if (scope.roleSlugs.includes("super_admin")) {
    return (
      <BlenderViewport>
        <Stage3D>{dashboard}</Stage3D>
      </BlenderViewport>
    );
  }

  return <div className="space-y-6">{dashboard}</div>;
}
