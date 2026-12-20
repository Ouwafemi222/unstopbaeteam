import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "success" | "warning" | "danger" | "info" | "neutral";
}

function Badge({ className, variant = "default", ...props }: BadgeProps) {
  const variants = {
    default: "bg-brand-green/15 text-brand-green border-brand-green/25",
    success: "bg-emerald-500/15 text-emerald-300 border-emerald-400/25",
    warning: "bg-amber-500/15 text-amber-300 border-amber-400/25",
    danger: "bg-red-500/15 text-red-300 border-red-400/25",
    info: "bg-sky-500/15 text-sky-300 border-sky-400/25",
    neutral: "bg-[#12243f] text-[#b7c3d6] border-[#f0c14b]/20",
  };

  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}

export { Badge };
