import Link from "next/link";
import { Briefcase, Mail, MessageSquare, Star, Trophy } from "lucide-react";
import { EvidencePreview } from "@/components/shared/evidence-preview";
import type { DayMemory, MemoryKind, OnThisDay as OnThisDayData } from "@/lib/year/on-this-day";

const ICONS: Record<MemoryKind, typeof Star> = {
  message: MessageSquare,
  order: Trophy,
  star: Star,
  account: Briefcase,
  email: Mail,
};

function whenLabel(memory: DayMemory) {
  if (memory.yearsAgo <= 0) return "Today";
  if (memory.yearsAgo === 1) return "1 year ago";
  return `${memory.yearsAgo} years ago`;
}

export function OnThisDay({ day }: { day: OnThisDayData }) {
  return (
    <section className="rounded-2xl border border-[#7b1e3a]/15 bg-[#2a1018] p-4 text-white shadow-sm sm:p-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#f6e8ec]">On this day</p>
        <h2 className="mt-1 text-lg font-extrabold">{day.label}</h2>
        <p className="mt-1 max-w-xl text-sm text-white/70">
          A memory of what was recorded on this date. Today starts the next one.
        </p>
      </div>

      {day.memories.length === 0 ? (
        <p className="mt-4 rounded-xl bg-white/10 px-4 py-6 text-sm text-white/80">
          Nothing is saved for {day.label} yet. A message, order, star, or account recorded today shows up here next year.
        </p>
      ) : (
        <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
          {day.memories.map((memory) => {
            const Icon = ICONS[memory.kind];
            return (
              <article key={memory.id} className="w-52 shrink-0 overflow-hidden rounded-2xl bg-white text-neutral-900">
                {memory.imageUrl ? (
                  <EvidencePreview
                    src={memory.imageUrl}
                    alt={memory.title}
                    className="h-36 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-36 items-center justify-center bg-[#f6e8ec]">
                    <Icon className="h-8 w-8 text-[#7b1e3a]" />
                  </div>
                )}
                <Link href={memory.href} className="block px-3 py-3 hover:bg-[#f6e8ec]">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-[#7b1e3a]">{whenLabel(memory)}</p>
                  <p className="mt-1 line-clamp-2 text-sm font-bold">{memory.title}</p>
                  <p className="mt-1 text-xs text-neutral-500">
                    {memory.detail} · {memory.memberName}
                  </p>
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
