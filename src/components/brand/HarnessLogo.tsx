import { cn } from "@/lib/utils";

/**
 * Harness mark: two rails with terminal pads and a bridge. It reads as an "H"
 * and as a wired harness at the same time.
 */
export function HarnessMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      <path
        d="M10 9.5v13M22 9.5v13M10 16h12"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
      />
      <circle cx="10" cy="8" r="2.5" fill="currentColor" />
      <circle cx="22" cy="8" r="2.5" fill="currentColor" />
      <circle cx="10" cy="24" r="2.5" fill="currentColor" />
      <circle cx="22" cy="24" r="2.5" fill="currentColor" />
    </svg>
  );
}

interface LogoProps {
  className?: string;
  markClassName?: string;
  wordmark?: boolean;
  wordmarkClassName?: string;
}

export function HarnessLogo({
  className,
  markClassName,
  wordmark = true,
  wordmarkClassName,
}: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "grid h-8 w-8 shrink-0 place-items-center rounded-[7px] bg-[#F5F5F3] text-[#050506]",
          markClassName,
        )}
      >
        <HarnessMark className="h-[18px] w-[18px]" />
      </span>
      {wordmark && (
        <span
          className={cn(
            "font-mono text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--text-primary)]",
            wordmarkClassName,
          )}
        >
          Harness
        </span>
      )}
    </span>
  );
}
