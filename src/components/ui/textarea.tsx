import * as React from "react";
import { cn } from "@/lib/utils";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, ...props }, ref) => (
  <textarea
    className={cn(
      "flex min-h-[80px] w-full rounded-lg border border-[#f0c14b]/22 bg-[#0a1730] px-3 py-2 text-sm text-[#f4f0e6] placeholder:text-[#8ea0b8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-green/30 focus-visible:border-brand-green disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    ref={ref}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export { Textarea };
