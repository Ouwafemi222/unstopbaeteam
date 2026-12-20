import type { ReactElement, ReactNode } from "react";

type ArtProps = { className?: string };

function Art({ className, children }: ArtProps & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <ellipse cx="16" cy="29" rx="9" ry="1.6" fill="#1a2d4d" />
      {children}
    </svg>
  );
}

function DashboardArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <rect x="5" y="6" width="22" height="16" rx="4" fill="#d4a017" />
      <rect x="7" y="8" width="18" height="11" rx="2" fill="#12243f" />
      <rect x="9" y="14" width="3" height="4" rx="1" fill="#f0c14b" />
      <rect x="13.5" y="11" width="3" height="7" rx="1" fill="#f0c36a" />
      <rect x="18" y="12.5" width="3" height="5.5" rx="1" fill="#f0c14b" />
      <rect x="13" y="22" width="6" height="2" rx="1" fill="#f0c14b" />
      <rect x="10" y="24" width="12" height="1.6" rx="0.8" fill="#d4a017" />
    </Art>
  );
}

function ChatArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <path d="M5 8.5h13a3.5 3.5 0 0 1 3.5 3.5v5a3.5 3.5 0 0 1-3.5 3.5H12l-3.5 3.2V20.5H5A3.5 3.5 0 0 1 1.5 17v-5A3.5 3.5 0 0 1 5 8.5z" fill="#f0c14b" />
      <circle cx="7.2" cy="14.2" r="1.15" fill="#f4f0e6" />
      <circle cx="11" cy="14.2" r="1.15" fill="#f4f0e6" />
      <circle cx="14.8" cy="14.2" r="1.15" fill="#f4f0e6" />
      <path d="M14 6.5h12.2a3 3 0 0 1 3 3v4.2a3 3 0 0 1-3 3H24l-2.4 2.3v-2.3h-7.6a3 3 0 0 1-3-3V9.5a3 3 0 0 1 3-3z" fill="#12243f" />
      <path d="M17.2 10.2h6.2" stroke="#f0c14b" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M17.2 12.8h4.2" stroke="#f0c36a" strokeWidth="1.3" strokeLinecap="round" />
    </Art>
  );
}

function YearArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <rect x="6" y="7" width="20" height="18" rx="3" fill="#f4f0e6" stroke="#f0c14b" strokeWidth="1.4" />
      <rect x="6" y="7" width="20" height="6" rx="3" fill="#f0c14b" />
      <rect x="6" y="10" width="20" height="3" fill="#f0c14b" />
      <circle cx="11" cy="10" r="1.1" fill="#f0c36a" />
      <circle cx="21" cy="10" r="1.1" fill="#f0c36a" />
      <circle cx="16" cy="18" r="3.2" fill="#f0c36a" />
      <path d="M16 15.6v2.4h1.8" stroke="#d4a017" strokeWidth="1.1" strokeLinecap="round" />
    </Art>
  );
}

function BookArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <path d="M16 8c-2.2-1.6-5-2-8-1.6v14.2c3-.5 5.8 0 8 1.6 2.2-1.6 5-2.1 8-1.6V6.4C21 6 18.2 6.4 16 8z" fill="#f0c14b" />
      <path d="M16 9.2c-2-1.4-4.6-1.8-7.2-1.5v12.4c2.6-.4 5.2.1 7.2 1.5V9.2z" fill="#12243f" />
      <path d="M16 9.2c2-1.4 4.6-1.8 7.2-1.5v12.4c-2.6-.4-5.2.1-7.2 1.5V9.2z" fill="#f4f0e6" />
      <path d="M18.2 12.2h3.2M18.2 15h3.2M18.2 17.6h2.2" stroke="#f0c14b" strokeWidth="0.9" strokeLinecap="round" />
    </Art>
  );
}

function EvalArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <rect x="8" y="5" width="16" height="21" rx="3" fill="#12243f" stroke="#f0c14b" strokeWidth="1.3" />
      <rect x="12" y="3.5" width="8" height="3.5" rx="1.4" fill="#f0c36a" />
      <path d="M12 13.5h8M12 17h8M12 20.5h5" stroke="#f0c14b" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="22.5" cy="21.5" r="4.2" fill="#f0c14b" />
      <path d="M20.6 21.5l1.3 1.4 2.4-2.8" stroke="#f0c36a" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </Art>
  );
}

function PhoneArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <rect x="10" y="4" width="12" height="22" rx="3" fill="#d4a017" />
      <rect x="11.5" y="6.5" width="9" height="15" rx="1.4" fill="#12243f" />
      <circle cx="16" cy="23.4" r="1.1" fill="#f0c36a" />
      <path d="M14 10.5h5M14 13h3.5" stroke="#f0c14b" strokeWidth="1.1" strokeLinecap="round" />
      <circle cx="20.2" cy="16.2" r="1.3" fill="#2f6b4f" />
    </Art>
  );
}

function AccountsArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <rect x="6" y="12" width="20" height="12" rx="2.5" fill="#f0c14b" />
      <rect x="6" y="12" width="20" height="4" fill="#d4a017" />
      <rect x="13" y="12" width="6" height="4" fill="#f0c36a" />
      <path d="M10 12V9.5A2.5 2.5 0 0 1 12.5 7h7A2.5 2.5 0 0 1 22 9.5V12" fill="none" stroke="#d4a017" strokeWidth="1.6" />
      <rect x="14" y="17.2" width="4" height="2.2" rx="0.6" fill="#f0c36a" />
    </Art>
  );
}

function MessagesArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <rect x="5" y="7" width="18" height="14" rx="3" fill="#f0c14b" />
      <path d="M9 21.5l2.2-3.2h-2.2" fill="#f0c14b" />
      <path d="M8.5 11.5h9M8.5 14.5h6" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="23" cy="11" r="5" fill="#f0c36a" />
      <path d="M23 8.8v2.6l1.6 1" stroke="#d4a017" strokeWidth="1.2" strokeLinecap="round" />
    </Art>
  );
}

function MailArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <rect x="4" y="9" width="24" height="15" rx="3" fill="#12243f" />
      <path d="M4 12.2l12 7.2 12-7.2" fill="#f0c14b" />
      <path d="M4 12.2l12 7.2 12-7.2V11a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v1.2z" fill="#f0c14b" />
      <circle cx="23.5" cy="20.5" r="3.3" fill="#f0c36a" />
      <path d="M22.2 20.5l.9.9 1.8-2" stroke="#d4a017" strokeWidth="1.1" strokeLinecap="round" />
    </Art>
  );
}

function OrdersArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <path d="M10 13h12v9.5a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V13z" fill="#f0c14b" />
      <path d="M9 8h14l-1.2 5H10.2L9 8z" fill="#f0c36a" />
      <rect x="14.2" y="8" width="3.6" height="5" fill="#f4f0e6" />
      <path d="M12.5 8c0-2 1.4-3.4 3.5-3.4S19.5 6 19.5 8" fill="none" stroke="#d4a017" strokeWidth="1.3" />
      <path d="M14.2 18.2h3.6" stroke="#f0c36a" strokeWidth="1.3" strokeLinecap="round" />
    </Art>
  );
}

function StarArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <circle cx="16" cy="15.5" r="9" fill="#12243f" />
      <path d="M16 7.2l2.1 4.4 4.8.6-3.5 3.3.9 4.7L16 17.9l-4.3 2.3.9-4.7-3.5-3.3 4.8-.6L16 7.2z" fill="#f0c36a" stroke="#d4a017" strokeWidth="0.6" strokeLinejoin="round" />
    </Art>
  );
}

function StarsArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <path d="M16 5.5l1.6 3.3 3.6.4-2.7 2.5.7 3.6L16 13.6l-3.2 1.7.7-3.6-2.7-2.5 3.6-.4L16 5.5z" fill="#f0c36a" />
      <path d="M8.2 16.2l1.2 2.4 2.6.3-2 1.8.5 2.6-2.3-1.3-2.3 1.3.5-2.6-2-1.8 2.6-.3 1.2-2.4z" fill="#f0c14b" />
      <path d="M23.8 16.2l1.2 2.4 2.6.3-2 1.8.5 2.6-2.3-1.3-2.3 1.3.5-2.6-2-1.8 2.6-.3 1.2-2.4z" fill="#f0c14b" />
    </Art>
  );
}

function ProspectsArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <circle cx="13" cy="11" r="4" fill="#12243f" stroke="#f0c14b" strokeWidth="1.2" />
      <path d="M6.5 23.5c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" fill="#f0c14b" />
      <circle cx="23.5" cy="12.5" r="4.2" fill="#f0c36a" />
      <path d="M23.5 10.4v4.2M21.4 12.5h4.2" stroke="#d4a017" strokeWidth="1.3" strokeLinecap="round" />
    </Art>
  );
}

function FinesArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <path d="M16 5.5l10 17.5H6L16 5.5z" fill="#f0c36a" stroke="#d4a017" strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M16 12v5.2" stroke="#d4a017" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="16" cy="19.6" r="1" fill="#d4a017" />
    </Art>
  );
}

function TeamFinesArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <circle cx="11" cy="11" r="3.2" fill="#12243f" stroke="#f0c14b" strokeWidth="1.1" />
      <circle cx="19.5" cy="11.5" r="2.6" fill="#f0c36a" />
      <path d="M5.5 22c.5-3 2.6-4.6 5.5-4.6 1.8 0 3.3.6 4.3 1.7" fill="#f0c14b" />
      <path d="M16 22.2c.3-2.2 1.8-3.4 3.8-3.4 2 0 3.4 1.1 3.9 3.4" fill="#d4a017" />
      <circle cx="24" cy="20" r="3.4" fill="#f0c36a" />
      <path d="M24 18.6v1.6" stroke="#d4a017" strokeWidth="1.1" strokeLinecap="round" />
      <circle cx="24" cy="21.4" r="0.6" fill="#d4a017" />
    </Art>
  );
}

function DebtArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <ellipse cx="16" cy="21" rx="8" ry="3" fill="#d4a017" />
      <ellipse cx="16" cy="19.2" rx="8" ry="3" fill="#f0c36a" />
      <ellipse cx="16" cy="16.4" rx="8" ry="3" fill="#f0c14b" />
      <ellipse cx="16" cy="14.6" rx="8" ry="3" fill="#f0c36a" />
      <ellipse cx="16" cy="11.8" rx="8" ry="3" fill="#f0c14b" />
      <ellipse cx="16" cy="10" rx="8" ry="3" fill="#12243f" />
      <path d="M16 8.2v3.6M14.6 9.4h2.2a1.2 1.2 0 0 1 0 2.4H15" stroke="#d4a017" strokeWidth="0.9" strokeLinecap="round" />
    </Art>
  );
}

function GoalsArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <circle cx="16" cy="15" r="9" fill="#12243f" />
      <circle cx="16" cy="15" r="6" fill="#f4f0e6" />
      <circle cx="16" cy="15" r="3.2" fill="#f0c14b" />
      <circle cx="16" cy="15" r="1.2" fill="#f0c36a" />
      <path d="M20.5 9.2l3.2-2.2.4 3.2" stroke="#d4a017" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </Art>
  );
}

function TeamArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <circle cx="16" cy="10" r="3.4" fill="#f0c14b" />
      <circle cx="8.2" cy="12" r="2.6" fill="#f0c36a" />
      <circle cx="23.8" cy="12" r="2.6" fill="#f0c36a" />
      <path d="M11 23.5c.4-3.2 2.3-5 5-5s4.6 1.8 5 5" fill="#f0c14b" />
      <path d="M4.8 23c.3-2.4 1.6-3.8 3.6-3.8 1.2 0 2.2.5 2.8 1.3" fill="#12243f" />
      <path d="M20.8 20.5c.6-.8 1.6-1.3 2.8-1.3 2 0 3.3 1.4 3.6 3.8" fill="#12243f" />
    </Art>
  );
}

function ProfileArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <circle cx="16" cy="15" r="9" fill="#f0c36a" />
      <circle cx="16" cy="15" r="7" fill="#12243f" />
      <circle cx="16" cy="13.2" r="2.6" fill="#f0c14b" />
      <path d="M11.2 20.2c.6-2.2 2.3-3.3 4.8-3.3s4.2 1.1 4.8 3.3" fill="#f0c14b" />
    </Art>
  );
}

function SettingsArt({ className }: ArtProps) {
  const teeth = [0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
    const rad = (deg * Math.PI) / 180;
    const x = 16 + Math.cos(rad) * 7.4;
    const y = 15.5 + Math.sin(rad) * 7.4;
    return (
      <rect
        key={deg}
        x={x - 1.7}
        y={y - 1.7}
        width="3.4"
        height="3.4"
        rx="0.8"
        fill="#f0c14b"
        transform={`rotate(${deg} ${x} ${y})`}
      />
    );
  });
  return (
    <Art className={className}>
      {teeth}
      <circle cx="16" cy="15.5" r="5.4" fill="#f0c14b" />
      <circle cx="16" cy="15.5" r="2.7" fill="#f0c36a" />
    </Art>
  );
}

function OversightArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <path d="M4 15.5S8.5 9 16 9s12 6.5 12 6.5-4.5 6.5-12 6.5S4 15.5 4 15.5z" fill="#12243f" stroke="#f0c14b" strokeWidth="1.3" />
      <circle cx="16" cy="15.5" r="3.3" fill="#f0c14b" />
      <circle cx="17.1" cy="14.4" r="1.1" fill="#f4f0e6" />
    </Art>
  );
}

function ServicesArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <rect x="6" y="14" width="14" height="5" rx="1.5" fill="#f0c14b" transform="rotate(-35 13 16.5)" />
      <circle cx="8.2" cy="20.5" r="2.3" fill="#f0c36a" />
      <circle cx="18.2" cy="10.2" r="2.3" fill="#f0c36a" />
      <circle cx="23" cy="20" r="4.5" fill="#d4a017" />
      <circle cx="23" cy="20" r="1.8" fill="#12243f" />
    </Art>
  );
}

function PerformanceArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <rect x="6" y="8" width="20" height="16" rx="3" fill="#12243f" />
      <rect x="9" y="16" width="3.2" height="5" rx="1" fill="#f0c14b" />
      <rect x="14.2" y="13" width="3.2" height="8" rx="1" fill="#f0c36a" />
      <rect x="19.4" y="10.5" width="3.2" height="10.5" rx="1" fill="#f0c14b" />
    </Art>
  );
}

function ActivityListArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <rect x="7" y="5" width="18" height="21" rx="3" fill="#f4f0e6" stroke="#f0c14b" strokeWidth="1.3" />
      <circle cx="12" cy="11" r="1.5" fill="#f0c36a" />
      <circle cx="12" cy="16" r="1.5" fill="#f0c14b" />
      <circle cx="12" cy="21" r="1.5" fill="#f0c36a" />
      <path d="M15.5 11h5M15.5 16h5M15.5 21h4" stroke="#d4a017" strokeWidth="1.2" strokeLinecap="round" />
    </Art>
  );
}

function GiftArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <rect x="7" y="14" width="18" height="11" rx="2" fill="#f0c14b" />
      <rect x="6" y="11" width="20" height="4" rx="1.2" fill="#f0c36a" />
      <rect x="14.5" y="11" width="3" height="14" fill="#12243f" />
      <path d="M16 11c-2.2 0-4-1.6-4-3.2 0-1.2 1.4-2.2 2.8-1.4 1 .6 1.2 2 1.2 4.6z" fill="#12243f" />
      <path d="M16 11c2.2 0 4-1.6 4-3.2 0-1.2-1.4-2.2-2.8-1.4-1 .6-1.2 2-1.2 4.6z" fill="#f4f0e6" />
    </Art>
  );
}

function MoneyArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <rect x="5" y="9" width="22" height="14" rx="3" fill="#2f6b4f" />
      <circle cx="16" cy="16" r="4" fill="#f0c36a" />
      <path d="M16 13.6v4.8M14.6 15h2.1a1.3 1.3 0 0 1 0 2.6H15" stroke="#d4a017" strokeWidth="1" strokeLinecap="round" />
      <circle cx="8.2" cy="16" r="1" fill="#12243f" />
      <circle cx="23.8" cy="16" r="1" fill="#12243f" />
    </Art>
  );
}

function SummaryArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <rect x="8" y="4.5" width="16" height="21" rx="2" fill="#f4f0e6" stroke="#f0c14b" strokeWidth="1.3" />
      <rect x="11" y="8" width="10" height="2" rx="1" fill="#f0c14b" />
      <rect x="11" y="12" width="4" height="6" rx="1" fill="#f0c36a" />
      <rect x="16.5" y="14" width="4" height="4" rx="1" fill="#f0c14b" />
      <path d="M11 20.5h10" stroke="#1a2d4d" strokeWidth="1.2" strokeLinecap="round" />
    </Art>
  );
}

function ArchiveArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <path d="M6 12h20l-1.5 11.5a2 2 0 0 1-2 1.7H9.5a2 2 0 0 1-2-1.7L6 12z" fill="#f0c14b" />
      <rect x="5" y="8" width="22" height="5" rx="1.5" fill="#f0c36a" />
      <rect x="13" y="15.5" width="6" height="2.4" rx="1" fill="#12243f" />
    </Art>
  );
}

function ReportsArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <rect x="9" y="7" width="14" height="17" rx="2" fill="#12243f" />
      <rect x="6" y="5" width="14" height="17" rx="2" fill="#f4f0e6" stroke="#f0c14b" strokeWidth="1.2" />
      <path d="M9 10h8M9 13.2h8M9 16.4h5" stroke="#f0c14b" strokeWidth="1.2" strokeLinecap="round" />
    </Art>
  );
}

function SearchArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <circle cx="14" cy="14" r="6.5" fill="#12243f" stroke="#f0c14b" strokeWidth="2" />
      <circle cx="12.4" cy="12.4" r="1.4" fill="#f4f0e6" />
      <path d="M18.6 18.6l5 5" stroke="#f0c36a" strokeWidth="2.4" strokeLinecap="round" />
    </Art>
  );
}

function ImportArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <rect x="6" y="14" width="20" height="10" rx="2.5" fill="#f0c14b" />
      <path d="M16 5v10" stroke="#d4a017" strokeWidth="2" strokeLinecap="round" />
      <path d="M11.5 11.5L16 16l4.5-4.5" stroke="#f0c36a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Art>
  );
}

function PulseArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <rect x="4" y="8" width="24" height="16" rx="4" fill="#12243f" />
      <path d="M6 16h4l2-4 3 8 2.5-5H26" fill="none" stroke="#f0c14b" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </Art>
  );
}

function ShieldArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <path d="M16 5.2l9 3.2v6.4c0 5-3.6 8.4-9 10.2-5.4-1.8-9-5.2-9-10.2V8.4l9-3.2z" fill="#f0c14b" />
      <circle cx="16" cy="13.5" r="2.3" fill="#f0c36a" />
      <path d="M12.4 20.2c.5-2 1.8-3 3.6-3s3.1 1 3.6 3" fill="#12243f" />
    </Art>
  );
}

function RemovedArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <circle cx="13" cy="11" r="3.6" fill="#12243f" stroke="#f0c14b" strokeWidth="1.2" />
      <path d="M6.5 23c.6-3.4 3-5.2 6.5-5.2 2 0 3.6.7 4.8 1.8" fill="#f0c14b" />
      <circle cx="23" cy="18" r="5" fill="#f0c36a" />
      <path d="M21.2 16.2l3.6 3.6M24.8 16.2l-3.6 3.6" stroke="#d4a017" strokeWidth="1.3" strokeLinecap="round" />
    </Art>
  );
}

function LogoutArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <path d="M6 8.5h8.5a2 2 0 0 1 2 2V22a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-11.5a2 2 0 0 1 2-2z" fill="#12243f" stroke="#f0c14b" strokeWidth="1.3" />
      <circle cx="12.2" cy="15.5" r="1.1" fill="#f0c36a" />
      <path d="M17 15.5h9.2" stroke="#d4a017" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M22.4 11.6l4.6 3.9-4.6 3.9z" fill="#f0c36a" />
    </Art>
  );
}

const ARTS: Record<string, (props: ArtProps) => ReactElement> = {
  dashboard: DashboardArt,
  chat: ChatArt,
  year: YearArt,
  book: BookArt,
  eval: EvalArt,
  phone: PhoneArt,
  accounts: AccountsArt,
  messages: MessagesArt,
  mail: MailArt,
  orders: OrdersArt,
  star: StarArt,
  stars: StarsArt,
  prospects: ProspectsArt,
  fines: FinesArt,
  teamfines: TeamFinesArt,
  debt: DebtArt,
  goals: GoalsArt,
  team: TeamArt,
  profile: ProfileArt,
  settings: SettingsArt,
  oversight: OversightArt,
  services: ServicesArt,
  performance: PerformanceArt,
  activitylist: ActivityListArt,
  gift: GiftArt,
  money: MoneyArt,
  summary: SummaryArt,
  archive: ArchiveArt,
  reports: ReportsArt,
  search: SearchArt,
  import: ImportArt,
  pulse: PulseArt,
  shield: ShieldArt,
  removed: RemovedArt,
  logout: LogoutArt,
};

export function artKey(href: string) {
  if (href === "/dashboard") return "dashboard";
  if (href.startsWith("/team-chat")) return "chat";
  if (href.startsWith("/year/summary")) return "summary";
  if (href.startsWith("/year")) return "year";
  if (href.startsWith("/team-blueprint")) return "book";
  if (href.startsWith("/weekly-evaluation")) return "eval";
  if (href.startsWith("/phone-numbers")) return "phone";
  if (href.startsWith("/level-accounts")) return "orders";
  if (href.startsWith("/my-accounts") || href === "/accounts" || href.startsWith("/accounts/")) return "accounts";
  if (href.startsWith("/my-messages") || href === "/messages" || href.startsWith("/messages/")) return "messages";
  if (href.startsWith("/chat-oversight")) return "oversight";
  if (href.startsWith("/my-emails") || href.startsWith("/emails")) return "mail";
  if (href.startsWith("/my-orders") || href.startsWith("/orders")) return "orders";
  if (href.startsWith("/my-stars")) return "star";
  if (href.startsWith("/stars")) return "stars";
  if (href.startsWith("/my-prospects")) return "prospects";
  if (href.startsWith("/my-fines")) return "fines";
  if (href.startsWith("/team-fines")) return "teamfines";
  if (href.startsWith("/fines")) return "fines";
  if (href.startsWith("/my-debts")) return "debt";
  if (href.startsWith("/my-monthly-plan")) return "goals";
  if (href.startsWith("/my-team")) return "team";
  if (href.startsWith("/removed-members")) return "removed";
  if (href === "/team-members") return "team";
  if (href.startsWith("/team-members/")) return "profile";
  if (href.startsWith("/services")) return "services";
  if (href.startsWith("/performance")) return "performance";
  if (href.startsWith("/weekly-activity")) return "activitylist";
  if (href.startsWith("/incentives")) return "gift";
  if (href.startsWith("/money")) return "money";
  if (href.startsWith("/reserved-accounts")) return "archive";
  if (href.startsWith("/reports")) return "reports";
  if (href.startsWith("/search")) return "search";
  if (href.startsWith("/import")) return "import";
  if (href.startsWith("/activity")) return "pulse";
  if (href.startsWith("/users")) return "shield";
  if (href.startsWith("/settings") || href.startsWith("/profile")) return "settings";
  return "dashboard";
}

export function NavArt({ href, className }: { href: string; className?: string }) {
  const Drawn = ARTS[artKey(href)] ?? DashboardArt;
  return <Drawn className={className} />;
}

export function LogoutArtIcon({ className }: ArtProps) {
  return <LogoutArt className={className} />;
}
