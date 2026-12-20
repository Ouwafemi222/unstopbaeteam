export function UtMark({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 128 128" className={`shrink-0 ${className}`} aria-hidden>
      <defs>
        <linearGradient id="ut-navy" x1="16" y1="8" x2="112" y2="124" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#12305f" />
          <stop offset="55%" stopColor="#071833" />
          <stop offset="100%" stopColor="#040b18" />
        </linearGradient>
        <linearGradient id="ut-gold" x1="28" y1="24" x2="96" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffe7a3" />
          <stop offset="38%" stopColor="#f0c14b" />
          <stop offset="100%" stopColor="#c8921d" />
        </linearGradient>
        <linearGradient id="ut-side" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a87412" />
          <stop offset="100%" stopColor="#6d4a0c" />
        </linearGradient>
      </defs>
      <rect width="128" height="128" rx="28" fill="url(#ut-navy)" />
      <ellipse cx="64" cy="108" rx="34" ry="5" fill="#02060e" opacity="0.45" />
      <g transform="translate(3.2 4.2)" fill="url(#ut-side)">
        <path d="M22 28h16v42c0 12 8 20 18 20s18-8 18-20V52h16v18c0 22-14 36-34 36S22 92 22 70V28z" />
        <path d="M86 28h36v16H110v56H98V44H86V28z" />
      </g>
      <g fill="url(#ut-gold)">
        <path d="M22 28h16v42c0 12 8 20 18 20s18-8 18-20V52h16v18c0 22-14 36-34 36S22 92 22 70V28z" />
        <path d="M86 28h36v16H110v56H98V44H86V28z" />
      </g>
      <g fill="#fff4cc" opacity="0.55">
        <path d="M24 30h12v4H24z" />
        <path d="M88 30h32v3H88z" />
      </g>
    </svg>
  );
}
