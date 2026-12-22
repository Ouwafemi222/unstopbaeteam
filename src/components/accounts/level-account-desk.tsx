"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Link2, Search } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { SellerLevelBadge } from "@/components/shared/status-badges";
import { SELLER_LEVELS, sellerLevelLabel, type SellerLevel } from "@/lib/accounts/seller-level";
import { shrinkEvidenceImage } from "@/lib/accounts/shrink-evidence";
import { usernameFromFiverrLink } from "@/lib/accounts/fiverr-link";
import { levelAccountEvidencePath, uploadMemberImage } from "@/lib/storage/member-uploads";

export type LevelAccountOption = {
  id: string;
  username: string;
  displayName: string | null;
  memberId: string;
  memberName: string;
  sellerLevel: string | null;
};

export type LevelEvidence = {
  id: string;
  kind: "completed" | "cancelled" | "review";
  url: string | null;
};

export type LevelMonthRecord = {
  id: string;
  accountId: string;
  yearMonth: string;
  accountName: string;
  sellerLevel: string;
  ordersCompleted: number;
  ordersCancelled: number;
  reviewCount: number;
  evidence: LevelEvidence[];
};

export type LevelMemberOption = {
  id: string;
  fullName: string;
};

const KINDS = [
  { key: "completed", label: "Completed orders", hint: "Pictures of completed orders" },
  { key: "cancelled", label: "Cancelled orders", hint: "Pictures of cancelled orders" },
  { key: "review", label: "Reviews", hint: "Pictures of the reviews" },
] as const;

export function LevelAccountDesk({
  accounts: initialAccounts,
  records,
  months,
  showMember,
  members,
  defaultMemberId,
}: {
  accounts: LevelAccountOption[];
  records: LevelMonthRecord[];
  months: string[];
  showMember: boolean;
  members: LevelMemberOption[];
  defaultMemberId: string;
}) {
  const router = useRouter();
  const [accounts, setAccounts] = useState(initialAccounts);
  const [search, setSearch] = useState("");
  const [link, setLink] = useState("");
  const [memberId, setMemberId] = useState(defaultMemberId);
  const [syncing, setSyncing] = useState(false);
  const [accountId, setAccountId] = useState(initialAccounts[0]?.id ?? "");
  const [yearMonth, setYearMonth] = useState(months[0] ?? "");
  const query = search.trim().toLowerCase();
  const visibleAccounts = useMemo(() => {
    if (!query) return accounts;
    return accounts.filter((item) => {
      const recordedNames = records
        .filter((row) => row.accountId === item.id)
        .map((row) => row.accountName)
        .join(" ");
      const haystack = [item.username, item.displayName, item.memberName, sellerLevelLabel(item.sellerLevel), recordedNames]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [accounts, query, records]);
  const account = accounts.find((item) => item.id === accountId) ?? null;
  const existing = records.find((row) => row.accountId === accountId && row.yearMonth === yearMonth) ?? null;
  const [accountName, setAccountName] = useState(existing?.accountName || account?.displayName || account?.username || "");
  const [sellerLevel, setSellerLevel] = useState<SellerLevel>(
    (existing?.sellerLevel as SellerLevel) || (account?.sellerLevel as SellerLevel) || "new_seller"
  );
  const [completed, setCompleted] = useState(String(existing?.ordersCompleted ?? 0));
  const [cancelled, setCancelled] = useState(String(existing?.ordersCancelled ?? 0));
  const [reviews, setReviews] = useState(String(existing?.reviewCount ?? 0));
  const [files, setFiles] = useState<Record<string, File[]>>({ completed: [], cancelled: [], review: [] });
  const [saving, setSaving] = useState(false);
  const pendingUsername = usernameFromFiverrLink(link);

  useEffect(() => {
    setAccounts(initialAccounts);
  }, [initialAccounts]);

  useEffect(() => {
    const saved = records.find((row) => row.accountId === accountId && row.yearMonth === yearMonth);
    if (!saved) return;
    setAccountName(saved.accountName);
    setSellerLevel(saved.sellerLevel as SellerLevel);
    setCompleted(String(saved.ordersCompleted));
    setCancelled(String(saved.ordersCancelled));
    setReviews(String(saved.reviewCount));
  }, [records, accountId, yearMonth]);

  const monthRecords = useMemo(
    () => records.filter((row) => row.accountId === accountId).sort((a, b) => b.yearMonth.localeCompare(a.yearMonth)),
    [records, accountId]
  );

  function chooseAccount(id: string, nextAccounts = accounts) {
    const next = nextAccounts.find((item) => item.id === id);
    const saved = records.find((row) => row.accountId === id && row.yearMonth === yearMonth);
    setAccountId(id);
    setAccountName(saved?.accountName || next?.displayName || next?.username || "");
    setSellerLevel((saved?.sellerLevel as SellerLevel) || (next?.sellerLevel as SellerLevel) || "new_seller");
    setCompleted(String(saved?.ordersCompleted ?? 0));
    setCancelled(String(saved?.ordersCancelled ?? 0));
    setReviews(String(saved?.reviewCount ?? 0));
    setFiles({ completed: [], cancelled: [], review: [] });
  }

  useEffect(() => {
    if (!query) return;
    if (visibleAccounts.some((item) => item.id === accountId)) return;
    const first = visibleAccounts[0];
    if (first) chooseAccount(first.id);
    // chooseAccount closes over the current month and records.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, visibleAccounts, accountId]);

  function chooseMonth(month: string) {
    const saved = records.find((row) => row.accountId === accountId && row.yearMonth === month);
    setYearMonth(month);
    setAccountName(saved?.accountName || account?.displayName || account?.username || "");
    setSellerLevel((saved?.sellerLevel as SellerLevel) || (account?.sellerLevel as SellerLevel) || "new_seller");
    setCompleted(String(saved?.ordersCompleted ?? 0));
    setCancelled(String(saved?.ordersCancelled ?? 0));
    setReviews(String(saved?.reviewCount ?? 0));
    setFiles({ completed: [], cancelled: [], review: [] });
  }

  async function syncFromLink() {
    if (!link.trim()) {
      toast.error("Paste the Fiverr link first.");
      return;
    }
    if (showMember && !memberId) {
      toast.error("Choose the team member who owns this account.");
      return;
    }
    setSyncing(true);
    try {
      const response = await fetch("/api/level-accounts/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ link, memberId: memberId || undefined }),
      });
      const body = (await response.json().catch(() => null)) as {
        error?: string;
        created?: boolean;
        account?: LevelAccountOption;
        profile?: {
          displayName: string | null;
          sellerLevel: SellerLevel | null;
          reviewCount: number | null;
          lookupOk: boolean;
          username: string;
        };
      } | null;
      if (!response.ok || !body?.account) {
        toast.error(body?.error ?? "Could not sync that Fiverr link.");
        return;
      }
      const nextAccount = body.account;
      const nextAccounts = accounts.some((item) => item.id === nextAccount.id)
        ? accounts.map((item) => (item.id === nextAccount.id ? nextAccount : item))
        : [nextAccount, ...accounts];
      setAccounts(nextAccounts);
      chooseAccount(nextAccount.id, nextAccounts);
      if (body.profile?.displayName) setAccountName(body.profile.displayName);
      if (body.profile?.sellerLevel) setSellerLevel(body.profile.sellerLevel);
      if (body.profile?.reviewCount != null) setReviews(String(body.profile.reviewCount));
      toast.success(
        body.created
          ? `@${nextAccount.username} was missing, so it is now on the website.`
          : `@${nextAccount.username} is synced from Fiverr.`
      );
      if (!body.profile?.lookupOk) {
        toast.message("Fiverr did not give the public page. Check the level and reviews, then save.");
      }
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not sync that Fiverr link.");
    } finally {
      setSyncing(false);
    }
  }

  async function addFiles(kind: string, list: FileList | null) {
    if (!list?.length) return;
    const next: File[] = [];
    for (const file of Array.from(list)) {
      if (!file.type.startsWith("image/")) {
        toast.error("Evidence must be a picture.");
        continue;
      }
      next.push(await shrinkEvidenceImage(file));
    }
    setFiles((current) => ({ ...current, [kind]: [...(current[kind] ?? []), ...next] }));
  }

  async function save() {
    if (!account && !pendingUsername) {
      toast.error("Choose an account, or paste the Fiverr link.");
      return;
    }
    setSaving(true);
    try {
      let current = account;
      if (!current && pendingUsername) {
        const syncResponse = await fetch("/api/level-accounts/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ link: link || pendingUsername, memberId: memberId || undefined }),
        });
        const syncBody = (await syncResponse.json().catch(() => null)) as { error?: string; account?: LevelAccountOption } | null;
        if (!syncResponse.ok || !syncBody?.account) {
          toast.error(syncBody?.error ?? "Could not add that account.");
          return;
        }
        current = syncBody.account;
        setAccounts((rows) => (rows.some((item) => item.id === current!.id) ? rows : [current!, ...rows]));
        setAccountId(current.id);
      }
      if (!current) return;

      const supabase = createClient();
      const evidence: Record<string, string[]> = { completed: [], cancelled: [], review: [] };
      for (const kind of KINDS) {
        for (const file of files[kind.key] ?? []) {
          const ext = file.name.split(".").pop() || "webp";
          const path = levelAccountEvidencePath(current.memberId, current.id, ext);
          await uploadMemberImage(supabase, file, path);
          evidence[kind.key].push(path);
        }
      }
      const response = await fetch("/api/level-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: current.id,
          link: link || undefined,
          memberId: memberId || undefined,
          yearMonth,
          accountName,
          sellerLevel,
          ordersCompleted: Number(completed),
          ordersCancelled: Number(cancelled),
          reviewCount: Number(reviews),
          evidence,
        }),
      });
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        toast.error(body?.error ?? "Could not save this month.");
        return;
      }
      toast.success("Month saved");
      setFiles({ completed: [], cancelled: [], review: [] });
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save this month.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-[#f0c14b]/20 bg-[#0c1a30] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#f0c14b]">Add from Fiverr</p>
            <h2 className="mt-1 text-lg font-extrabold text-[#f4f0e6]">Paste the account link</h2>
            <p className="mt-1 max-w-2xl text-sm text-[#8ea0b8]">
              If the account is not on the website yet, paste the profile link or the manage gigs link. The site adds the
              account from that username. When Fiverr shows the public page, the level and reviews are filled in too.
            </p>
          </div>
        </div>
        <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_auto]">
          <div className="relative">
            <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8ea0b8]" />
            <Input
              value={link}
              onChange={(event) => setLink(event.target.value)}
              placeholder="https://www.fiverr.com/users/username/manage_gigs"
              className="h-12 pl-10"
              aria-label="Fiverr account link"
            />
          </div>
          <Button type="button" className="h-12 px-6" onClick={() => void syncFromLink()} disabled={syncing}>
            {syncing ? "Syncing…" : "Sync from Fiverr"}
          </Button>
        </div>
        {showMember ? (
          <div className="mt-3 max-w-sm space-y-2">
            <Label htmlFor="level-owner">Team member who owns this account</Label>
            <Select id="level-owner" value={memberId} onChange={(event) => setMemberId(event.target.value)}>
              <option value="">Choose member</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.fullName}
                </option>
              ))}
            </Select>
          </div>
        ) : null}
        {pendingUsername ? <p className="mt-2 text-xs text-[#8ea0b8]">Username from that link: @{pendingUsername}</p> : null}
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,22rem)_1fr]">
        <section className="rounded-3xl border border-[#f0c14b]/20 bg-[#0c1a30] p-4">
          <Label htmlFor="level-account-search">Search accounts on this page</Label>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8ea0b8]" />
            <Input
              id="level-account-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name, username, member, or level"
              className="h-11 pl-10"
            />
          </div>
          <p className="mt-2 text-xs text-[#8ea0b8]">
            {query
              ? `${visibleAccounts.length} of ${accounts.length} match “${search.trim()}”`
              : `${accounts.length} account${accounts.length === 1 ? "" : "s"} on this page`}
          </p>
          {visibleAccounts.length > 0 ? (
            <ul className="mt-3 max-h-[32rem] space-y-2 overflow-y-auto">
              {visibleAccounts.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => chooseAccount(item.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-3 py-3 text-left ${
                      item.id === accountId ? "border-[#f0c14b] bg-[#12243f]" : "border-[#f0c14b]/15 bg-[#0a1730]"
                    }`}
                  >
                    <span>
                      <span className="block text-sm font-semibold text-[#f4f0e6]">{item.displayName || item.username}</span>
                      <span className="text-xs text-[#8ea0b8]">
                        {showMember ? `${item.memberName} · ` : ""}@{item.username}
                      </span>
                    </span>
                    <SellerLevelBadge level={item.sellerLevel} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-[#8ea0b8]">
              {accounts.length === 0
                ? "No account is on this page yet. Paste a Fiverr link above to add one."
                : "No accounts match that search."}
            </p>
          )}
        </section>

        <div className="space-y-4">
          <section className="rounded-3xl border border-[#f0c14b]/20 bg-[#0c1a30] p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#f0c14b]">This month</p>
                <h2 className="mt-1 text-xl font-extrabold text-[#f4f0e6]">
                  {account ? account.displayName || account.username : pendingUsername ? `@${pendingUsername}` : "Choose an account"}
                </h2>
                <p className="mt-1 text-sm text-[#8ea0b8]">
                  {account
                    ? `@${account.username}${showMember ? ` · ${account.memberName}` : ""}`
                    : "Sync a Fiverr link, or pick an account from the list."}
                </p>
              </div>
              {account ? <SellerLevelBadge level={sellerLevel} /> : null}
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="level-month">Month</Label>
                <Select id="level-month" value={yearMonth} onChange={(event) => chooseMonth(event.target.value)}>
                  {months.map((month) => (
                    <option key={month} value={month}>
                      {month}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="level-name">Name on Fiverr</Label>
                <Input id="level-name" value={accountName} onChange={(event) => setAccountName(event.target.value)} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>Level this month</Label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {SELLER_LEVELS.map((level) => (
                    <button
                      key={level.value}
                      type="button"
                      onClick={() => setSellerLevel(level.value)}
                      className={`rounded-2xl border px-3 py-3 text-sm font-semibold ${
                        sellerLevel === level.value
                          ? "border-[#f0c14b] bg-[#f0c14b] text-[#071833]"
                          : "border-[#f0c14b]/20 bg-[#0a1730] text-[#f4f0e6]"
                      }`}
                    >
                      {level.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="level-completed">Orders completed</Label>
                <Input id="level-completed" inputMode="numeric" value={completed} onChange={(event) => setCompleted(event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="level-cancelled">Orders cancelled</Label>
                <Input id="level-cancelled" inputMode="numeric" value={cancelled} onChange={(event) => setCancelled(event.target.value)} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="level-reviews">Reviews</Label>
                <Input id="level-reviews" inputMode="numeric" value={reviews} onChange={(event) => setReviews(event.target.value)} />
              </div>
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-3">
            {KINDS.map((kind) => (
              <section key={kind.key} className="rounded-3xl border border-[#f0c14b]/20 bg-[#0c1a30] p-4">
                <h3 className="text-sm font-semibold text-[#f4f0e6]">{kind.label}</h3>
                <p className="mt-1 text-xs text-[#8ea0b8]">{kind.hint}. You can add more than 4 pictures.</p>
                <label className="mt-3 inline-flex h-10 cursor-pointer items-center rounded-lg bg-[#f0c14b] px-4 text-sm font-semibold text-[#071833]">
                  Add pictures
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="sr-only"
                    onChange={(event) => {
                      void addFiles(kind.key, event.target.files);
                      event.target.value = "";
                    }}
                  />
                </label>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {(existing?.evidence ?? [])
                    .filter((item) => item.kind === kind.key)
                    .map((item) =>
                      item.url ? (
                        <a key={item.id} href={item.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-[#f0c14b]/15 bg-[#0a1730]">
                          <img src={item.url} alt={kind.label} className="h-24 w-full object-contain" />
                        </a>
                      ) : null
                    )}
                  {(files[kind.key] ?? []).map((file, index) => (
                    <div key={`${file.name}-${index}`} className="rounded-xl border border-[#f0c14b]/15 bg-[#12243f] px-2 py-3 text-xs text-[#f4f0e6]">
                      {file.name}
                      <p className="mt-1 text-[11px] text-[#8ea0b8]">{Math.max(1, Math.round(file.size / 1024))} KB</p>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <Button
            type="button"
            className="h-12 w-full sm:w-auto"
            onClick={() => void save()}
            disabled={saving || !accountName.trim() || (!account && !pendingUsername)}
          >
            {saving ? "Saving…" : "Save this month"}
          </Button>

          <section className="space-y-3">
            <h2 className="text-lg font-extrabold text-[#f4f0e6]">Months already recorded</h2>
            {monthRecords.length === 0 ? (
              <p className="text-sm text-[#8ea0b8]">No month recorded for this account yet.</p>
            ) : (
              monthRecords.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => chooseMonth(row.yearMonth)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f0c14b]/15 bg-[#0c1a30] px-4 py-3 text-left"
                >
                  <span>
                    <span className="block text-sm font-semibold text-[#f4f0e6]">
                      {row.yearMonth} · {row.accountName}
                    </span>
                    <span className="text-xs text-[#8ea0b8]">
                      {row.ordersCompleted} completed · {row.ordersCancelled} cancelled · {row.reviewCount} reviews · {row.evidence.length} pictures
                    </span>
                  </span>
                  <SellerLevelBadge level={row.sellerLevel} />
                </button>
              ))
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
