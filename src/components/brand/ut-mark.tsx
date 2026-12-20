export function UtMark({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-[10px] bg-[#5c1228] shadow-sm ring-1 ring-[#e4c48a] ${className}`}
      aria-hidden
    >
      <span className="font-serif text-[0.95em] font-semibold leading-none tracking-[0.08em] text-[#f6e8ec]">
        UT
      </span>
    </span>
  );
}
