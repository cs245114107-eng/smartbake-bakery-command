import { cn } from "@/lib/utils";

/** SmartBake brand mark: a bread loaf beside a stalk of wheat. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("size-10", className)} role="img" aria-label="SmartBake logo">
      <rect width="48" height="48" rx="13" fill="var(--chocolate-soft)" />
      <path
        d="M8 31c0-7.5 4.6-12 11-12s11 4.5 11 12v3a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2z"
        fill="var(--orange)"
      />
      <path
        d="M13.5 24.500l3 4M18.5 23l3 4.500M23.5 24.500l2.5 3.5"
        stroke="var(--cream)"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      <g fill="var(--orange-glow)">
        <path d="M37 38V17" stroke="var(--orange-glow)" strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="37" cy="13" rx="2.3" ry="4" />
        <ellipse cx="33.3" cy="19" rx="2" ry="3.6" transform="rotate(-32 33.3 19)" />
        <ellipse cx="40.7" cy="19" rx="2" ry="3.6" transform="rotate(32 40.7 19)" />
        <ellipse cx="33.3" cy="26" rx="2" ry="3.6" transform="rotate(-32 33.3 26)" />
        <ellipse cx="40.7" cy="26" rx="2" ry="3.6" transform="rotate(32 40.7 26)" />
      </g>
    </svg>
  );
}

export function Logo({ className, tagline = true }: { className?: string; tagline?: boolean }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <LogoMark className="size-11 shrink-0" />
      <div className="min-w-0 leading-tight">
        <p className="font-display text-xl font-semibold tracking-tight">
          Smart<span className="text-orange">Bake</span>
        </p>
        {tagline && (
          <p className="truncate text-[11px] uppercase tracking-[0.14em] opacity-70">
            Bakery Production System
          </p>
        )}
      </div>
    </div>
  );
}

/** Decorative wheat stalk used as a subtle background illustration. */
export function Wheat({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 120" className={className} aria-hidden="true" fill="currentColor">
      <path d="M20 118V22" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <ellipse cx="20" cy="12" rx="5" ry="11" />
      {[30, 48, 66, 84].map((y) => (
        <g key={y}>
          <ellipse cx="10" cy={y} rx="4.5" ry="10" transform={`rotate(-30 10 ${y})`} />
          <ellipse cx="30" cy={y} rx="4.5" ry="10" transform={`rotate(30 30 ${y})`} />
        </g>
      ))}
    </svg>
  );
}

/** Bakery-themed loading animation: a loaf rising with steam. */
export function BakeryLoader({ label = "Warming up the oven…" }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background" role="status">
      <svg viewBox="0 0 96 80" className="w-28 text-orange" aria-hidden="true">
        {[30, 48, 66].map((x, i) => (
          <path
            key={x}
            d={`M${x} 26c-4-4 4-8 0-12`}
            stroke="var(--chocolate-soft)"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
            className="animate-steam"
            style={{ animationDelay: `${i * 0.3}s` }}
          />
        ))}
        <g className="animate-bread-rise">
          <path
            d="M14 62c0-18 14-28 34-28s34 10 34 28v6a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4z"
            fill="currentColor"
          />
          <path
            d="M30 46l6 9M45 42l6 10M60 46l5 8"
            stroke="var(--cream)"
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
        </g>
        <path d="M6 74h84" stroke="var(--chocolate)" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <p className="font-display text-lg text-foreground">{label}</p>
    </div>
  );
}
