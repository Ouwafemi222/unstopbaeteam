"use client";

import { Star } from "lucide-react";
import {
  clampStarRating,
  formatStarRating,
  starFillPercent,
  starPointPercent,
} from "@/lib/incentives/star-rating";

export function StarScore({
  value,
  onChange,
  size = "md",
}: {
  value: number | null;
  onChange?: (next: number) => void;
  size?: "sm" | "md";
}) {
  const interactive = Boolean(onChange);
  const whole = value == null ? 0 : Math.floor(clampStarRating(value));
  const tenths = value == null || value >= 5 ? 0 : Math.round((clampStarRating(value) - whole) * 10);
  const point = starPointPercent(value);
  const starClass = size === "sm" ? "h-6 w-6" : "h-11 w-11";
  const checked = value != null;

  function chooseWhole(index: number) {
    if (!onChange) return;
    if (index >= 5) {
      onChange(5);
      return;
    }
    const kept = value != null && value < 5 ? Math.round((clampStarRating(value) - Math.floor(value)) * 10) / 10 : 0;
    onChange(clampStarRating(index + kept));
  }

  const label = !checked
    ? "Check the empty stars"
    : value >= 5
      ? "5.0 · the bar is full"
      : `${formatStarRating(value)} · ${tenths === 0 ? "0" : `0.${tenths}`} after ${whole} star${whole === 1 ? "" : "s"}`;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1.5" role={interactive ? "group" : undefined} aria-label="Star rating">
        {[1, 2, 3, 4, 5].map((index) => {
          const fill = starFillPercent(value, index);
          const star = (
            <>
              <Star className={`${starClass} text-neutral-300`} strokeWidth={1.6} />
              <span
                className="absolute inset-y-0 left-0 overflow-hidden transition-[width] duration-500 ease-out"
                style={{ width: `${fill}%` }}
              >
                <Star className={`${starClass} fill-amber-400 text-amber-500`} strokeWidth={1.6} />
              </span>
            </>
          );
          if (!interactive) {
            return (
              <span key={index} className={`relative ${starClass}`} aria-hidden>
                {star}
              </span>
            );
          }
          return (
            <button
              key={index}
              type="button"
              onClick={() => chooseWhole(index)}
              className={`relative ${starClass} rounded-md`}
              aria-label={index === 1 ? "1 star" : `${index} stars`}
              aria-pressed={whole >= index}
            >
              {star}
            </button>
          );
        })}
      </div>
      <div>
        <div className="h-3 overflow-hidden rounded-full bg-neutral-200">
          <div
            className="h-full rounded-full bg-[#7b1e3a] transition-[width] duration-500 ease-out"
            style={{ width: `${point}%` }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[#5c1228]">{label}</p>
          {checked && value < 5 ? (
            <p className="text-xs text-neutral-500">Slide the point</p>
          ) : null}
        </div>
        {interactive && checked && value < 5 ? (
          <input
            type="range"
            min={0}
            max={9}
            step={1}
            value={tenths}
            aria-label="Point after the stars"
            onChange={(event) => onChange?.(clampStarRating(whole + Number(event.target.value) / 10))}
            className="mt-2 w-full accent-[#7b1e3a]"
          />
        ) : null}
      </div>
    </div>
  );
}
