"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { SellerLevelBadge } from "@/components/shared/status-badges";
import { SELLER_LEVELS, sellerLevelLabel, type SellerLevel } from "@/lib/accounts/seller-level";
import { shrinkEvidenceImage } from "@/lib/accounts/shrink-evidence";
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

const KINDS = [
  { key: "completed", label: "Completed order evidence" },
  { key: "cancelled", label: "Cancelled order evidence" },
  { key: "review", label: "Review evidence" },
] as const;

export function LevelAccountDesk({
  accounts,
  records,
  months,
  showMember,
}: {
  accounts: LevelAccountOption[];
  records: LevelMonthRecord[];
  months: string[];
  showMember: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [yearMonth, setYearMonth] = useState(months[0] ?? "");
  const query = search.trim().toLowerCase();
  const visibleAccounts = useMemo(() => {
    if (!query) return accounts;
    return accounts.filter((item) => {
      const recordedNames = records
        .filter((row) => row.accountId === item.id)
        .map((row) => row.accountName)
        .join(" ");
      const haystack = [
        item.username,
        item.displayName,
        item.memberName,
        sellerLevelLabel(item.sellerLevel),
        recordedNames,
      ]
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

  function chooseAccount(id: string) {
    const next = accounts.find((item) => item.id === id);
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
    if (!account) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const evidence: Record<string, string[]> = { completed: [], cancelled: [], review: [] };
      for (const kind of KINDS) {
        for (const file of files[kind.key] ?? []) {
          const ext = file.name.split(".").pop() || "webp";
          const path = levelAccountEvidencePath(account.memberId, account.id, ext);
          await uploadMemberImage(supabase, file, path);
          evidence[kind.key].push(path);
        }
      }
      const response = await fetch("/api/level-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: account.id,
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

  if (accounts.length === 0) {
    return <p className="text-sm text-neutral-500">Open a Fiverr account first. Level details are recorded after the account exists.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border bg-white p-4">
        <Label htmlFor="level-account-search">Search accounts on this page</Label>
        <div className="relative mt-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <Input
            id="level-account-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by account name, username, member, or level"
            className="h-11 pl-10"
            aria-label="Search level accounts"
          />
        </div>
        <p className="mt-2 text-xs text-neutral-500">
          {query
            ? `${visibleAccounts.length} of ${accounts.length} match “${search.trim()}”`
            : `${accounts.length} account${accounts.length === 1 ? "" : "s"} on this page`}
        </p>
        {visibleAccounts.length > 0 ? (
          <ul className="mt-3 max-h-72 space-y-1 overflow-y-auto">
            {visibleAccounts.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => chooseAccount(item.id)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left ${
                    item.id === accountId ? "border-[#f0c14b] bg-[#12243f]" : "border-neutral-200 bg-white"
                  }`}
                >
                  <span>
                    <span className="block text-sm font-semibold text-neutral-900">
                      {item.displayName || item.username}
                    </span>
                    <span className="text-xs text-neutral-500">
                      {showMember ? `${item.memberName} · ` : ""}
                      {item.username}
                    </span>
                  </span>
                  <SellerLevelBadge level={item.sellerLevel} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-neutral-500">No accounts match that search.</p>
        )}
      </div>

      <div className="grid gap-4 rounded-2xl border bg-white p-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="level-account">Account</Label>
          <Select
            id="level-account"
            value={visibleAccounts.some((item) => item.id === accountId) ? accountId : ""}
            onChange={(event) => {
              if (event.target.value) chooseAccount(event.target.value);
            }}
          >
            {visibleAccounts.length === 0 ? <option value="">No matching account</option> : null}
            {visibleAccounts.map((item) => (
              <option key={item.id} value={item.id}>
                {showMember ? `${item.memberName} · ` : ""}
                {item.displayName || item.username}
              </option>
            ))}
          </Select>
        </div>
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
          <Label htmlFor="level-name">Name</Label>
          <Input id="level-name" value={accountName} onChange={(event) => setAccountName(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="level-value">Level this month</Label>
          <Select id="level-value" value={sellerLevel} onChange={(event) => setSellerLevel(event.target.value as SellerLevel)}>
            {SELLER_LEVELS.map((level) => (
              <option key={level.value} value={level.value}>
                {level.label}
              </option>
            ))}
          </Select>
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

      {KINDS.map((kind) => (
        <section key={kind.key} className="rounded-2xl border bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">{kind.label}</h2>
              <p className="text-xs text-neutral-500">Add more than 4 pictures. Large PNG files are shrunk, and the picture stays the same resolution.</p>
            </div>
            <label className="inline-flex h-10 cursor-pointer items-center rounded-lg bg-[#7b1e3a] px-4 text-sm font-semibold text-white">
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
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(existing?.evidence ?? [])
              .filter((item) => item.kind === kind.key)
              .map((item) =>
                item.url ? (
                  <a key={item.id} href={item.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border bg-neutral-50">
                    <img src={item.url} alt={kind.label} className="h-28 w-full object-contain" />
                  </a>
                ) : null
              )}
            {(files[kind.key] ?? []).map((file, index) => (
              <div key={`${file.name}-${index}`} className="rounded-xl border bg-[#f6e8ec] px-2 py-3 text-xs text-[#5c1228]">
                {file.name}
                <p className="mt-1 text-[11px] text-neutral-500">{Math.max(1, Math.round(file.size / 1024))} KB</p>
              </div>
            ))}
          </div>
        </section>
      ))}

      <Button
        type="button"
        onClick={() => void save()}
        disabled={saving || !accountName.trim() || !visibleAccounts.some((item) => item.id === accountId)}
      >
        {saving ? "Saving…" : "Save this month"}
      </Button>

      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-neutral-900">Months already recorded</h2>
        {monthRecords.length === 0 ? (
          <p className="text-sm text-neutral-500">No month recorded for this account yet.</p>
        ) : (
          monthRecords.map((row) => (
            <button
              key={row.id}
              type="button"
              onClick={() => chooseMonth(row.yearMonth)}
              className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white px-4 py-3 text-left"
            >
              <span>
                <span className="block text-sm font-semibold text-neutral-900">
                  {row.yearMonth} · {row.accountName}
                </span>
                <span className="text-xs text-neutral-500">
                  {row.ordersCompleted} completed · {row.ordersCancelled} cancelled · {row.reviewCount} reviews · {row.evidence.length} pictures
                </span>
              </span>
              <SellerLevelBadge level={row.sellerLevel} />
            </button>
          ))
        )}
      </section>
    </div>
  );
}
