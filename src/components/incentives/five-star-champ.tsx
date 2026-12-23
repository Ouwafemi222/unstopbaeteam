"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Star, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isFiveStarLiveEvent } from "@/lib/live/five-star-event";
import { formatStarRating, ratingFromSummary, starFillPercent } from "@/lib/incentives/star-rating";
import { memberIdIsRemoved } from "@/lib/members/visibility";
import { OverlayPortal } from "@/components/shared/overlay-portal";
import type { TeamLiveEvent } from "@/types/database";

const STAR_STEP_MS = 200;
const NAME_HOLD_MS = 3200;
const CATCH_UP_MS = 3 * 60_000;

type Champ = { id: string; name: string; rating?: number };

function champSteps(rating: number) {
  const whole = Math.min(5, Math.max(1, Math.floor(rating)));
  const point = Math.round((rating - whole) * 10) / 10;
  return point > 0 && whole < 5 ? whole + 1 : whole;
}

export function FiveStarChamp() {
  const supabase = createClient();
  const queueRef = useRef<Champ[]>([]);
  const showingRef = useRef(false);
  const seenRef = useRef(new Set<string>());
  const suppressNameRef = useRef<string | null>(null);
  const [current, setCurrent] = useState<Champ | null>(null);
  const [lit, setLit] = useState(0);
  const [showName, setShowName] = useState(false);

  const pump = useCallback(() => {
    if (showingRef.current) return;
    const next = queueRef.current.shift();
    if (!next) return;
    showingRef.current = true;
    setLit(0);
    setShowName(false);
    setCurrent(next);
  }, []);

  const enqueue = useCallback(
    (item: Champ, source: "local" | "live") => {
      if (!item.id || !item.name || seenRef.current.has(item.id)) return;
      if (source === "live" && suppressNameRef.current === item.name) {
        suppressNameRef.current = null;
        seenRef.current.add(item.id);
        return;
      }
      seenRef.current.add(item.id);
      if (source === "local") suppressNameRef.current = item.name;
      queueRef.current.push(item);
      pump();
    },
    [pump]
  );

  const finish = useCallback(() => {
    showingRef.current = false;
    setCurrent(null);
    setLit(0);
    setShowName(false);
    pump();
  }, [pump]);

  useEffect(() => {
    if (!current) return;
    const steps = champSteps(current.rating ?? 5);
    const timers = Array.from({ length: steps }, (_, index) =>
      setTimeout(() => setLit(index + 1), index * STAR_STEP_MS)
    );
    const revealAt = Math.max(0, steps - 1) * STAR_STEP_MS + 180;
    timers.push(setTimeout(() => setShowName(true), revealAt));
    timers.push(setTimeout(finish, revealAt + NAME_HOLD_MS));
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      timers.forEach(clearTimeout);
      document.body.style.overflow = prev;
    };
  }, [current, finish]);

  useEffect(() => {
    function onLocal(event: Event) {
      const detail = (event as CustomEvent<Champ>).detail;
      if (!detail?.name) return;
      enqueue(
        { id: detail.id || `local-${Date.now()}`, name: detail.name, rating: detail.rating },
        "local"
      );
    }
    window.addEventListener("five-star-champ", onLocal);

    let cancelled = false;

    async function boot() {
      const byId = new Map<string, TeamLiveEvent>();
      const response = await fetch("/api/live-events", { cache: "no-store" });
      if (response.ok) {
        const body = (await response.json().catch(() => null)) as { events?: TeamLiveEvent[] } | null;
        for (const event of body?.events ?? []) byId.set(event.id, event);
      }
      const { data } = await supabase
        .from("team_live_events")
        .select("id, kind, actor_name, summary, team_member_id, created_at")
        .order("created_at", { ascending: false })
        .limit(20);
      for (const event of (data as TeamLiveEvent[]) ?? []) byId.set(event.id, event);
      const rows = [...byId.values()];
      if (cancelled) return;
      const now = Date.now();
      for (const row of rows) {
        if (!isFiveStarLiveEvent(row)) continue;
        const age = now - new Date(row.created_at).getTime();
        if (age > CATCH_UP_MS) continue;
        if (await memberIdIsRemoved(supabase, row.team_member_id)) continue;
        enqueue(
          { id: row.id, name: row.actor_name, rating: ratingFromSummary(row.summary) ?? 5 },
          "live"
        );
      }
    }

    void boot();

    const channel = supabase
      .channel("five-star-champ")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "team_live_events" },
        (payload) => {
          const row = payload.new as TeamLiveEvent;
          if (!row?.id || !isFiveStarLiveEvent(row)) return;
          void memberIdIsRemoved(supabase, row.team_member_id).then((removed) => {
            if (removed) return;
            enqueue(
              { id: row.id, name: row.actor_name, rating: ratingFromSummary(row.summary) ?? 5 },
              "live"
            );
          });
        }
      )
      .subscribe();

    const interval = setInterval(() => {
      void boot();
    }, 8000);

    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener("five-star-champ", onLocal);
      void supabase.removeChannel(channel);
    };
  }, [enqueue, supabase]);

  if (!current) return null;

  const rating = current.rating ?? 5;
  const steps = champSteps(rating);
  const whole = Math.floor(rating);
  const shown = showName || lit > whole ? rating : lit;
  const countLabel =
    lit >= steps && rating < 5 && rating !== whole
      ? `${formatStarRating(rating)} stars`
      : lit <= 1
        ? "1 star"
        : `${Math.min(lit, 5)} stars`;

  return (
    <OverlayPortal>
    <div className="fixed inset-0 z-[85] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[#3d0c1c]/75 backdrop-blur-sm" onClick={finish} />
      <div className="celebration-card relative w-full max-w-md overflow-hidden rounded-3xl border border-[#f0c14b]/35 bg-[#0c1a30] px-6 py-8 text-center text-[#f4f0e6] shadow-2xl order-win-pop">
        <button
          type="button"
          onClick={finish}
          className="absolute right-3 top-3 rounded-full bg-white/10 p-1.5 hover:bg-white/20"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-rose-100">Pop champ</p>
        <div className="mt-5 flex items-center justify-center gap-2 sm:gap-3" aria-hidden>
          {[1, 2, 3, 4, 5].map((step) => {
            const fill = starFillPercent(shown, step);
            return (
              <span key={step} className="relative h-9 w-9 sm:h-11 sm:w-11" aria-hidden>
                <Star className="h-9 w-9 text-white/25 sm:h-11 sm:w-11" strokeWidth={1.6} />
                <span
                  className="absolute inset-y-0 left-0 overflow-hidden transition-[width] duration-300"
                  style={{ width: `${fill}%` }}
                >
                  <Star
                    className="h-9 w-9 fill-amber-300 text-amber-200 star-champ-pop sm:h-11 sm:w-11"
                    strokeWidth={1.6}
                  />
                </span>
              </span>
            );
          })}
        </div>
        <div className="mt-6 min-h-[5.5rem]">
          {showName ? (
            <div className="order-win-pop">
              <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{current.name}</h2>
              <p className="mt-2 text-base text-rose-50/90">received {formatStarRating(rating)} stars</p>
            </div>
          ) : (
            <h2 className="text-4xl font-extrabold tracking-tight text-amber-200">{lit === 0 ? "1 star" : countLabel}</h2>
          )}
        </div>
      </div>
    </div>
    </OverlayPortal>
  );
}
