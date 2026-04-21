import { cn } from "@/lib/utils";

interface BudgetRingProps {
  spent: number;
  budget: number;
  size?: number;
  className?: string;
}

/** Circular progress ring matching the inspiration image (image 1).
 * The ring fills clockwise from the top; the indicator pill (with arrow) sits
 * at the leading edge of progress.
 */
export function BudgetRing({ spent, budget, size = 220, className }: BudgetRingProps) {
  const safeBudget = budget > 0 ? budget : 0;
  const pct = safeBudget > 0 ? Math.min(spent / safeBudget, 1) : 0;
  const pctDisplay = safeBudget > 0 ? Math.round((spent / safeBudget) * 100) : 0;
  const stroke = Math.max(14, size * 0.085);
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - pct);

  // Indicator position (start angle = -90deg, going clockwise)
  const angle = -Math.PI / 2 + pct * 2 * Math.PI;
  const cx = size / 2 + radius * Math.cos(angle);
  const cy = size / 2 + radius * Math.sin(angle);

  const overBudget = safeBudget > 0 && spent > safeBudget;
  const warning = pct >= 0.8 && !overBudget;

  return (
    <div className={cn("relative inline-flex items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90 overflow-visible">
        {/* Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={stroke}
          className="opacity-60"
        />
        {/* Progress */}
        {safeBudget > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="url(#budgetGradient)"
            strokeWidth={stroke}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: "stroke-dashoffset 0.8s cubic-bezier(0.4,0,0.2,1)" }}
          />
        )}
        <defs>
          <linearGradient id="budgetGradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--primary)" />
            <stop offset="100%" stopColor="var(--primary-glow)" />
          </linearGradient>
        </defs>
      </svg>

      {/* Center text */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
        <div className="text-3xl sm:text-4xl font-bold tracking-tight" style={{ color: overBudget ? "var(--destructive)" : "var(--foreground)" }}>
          {pctDisplay}%
        </div>
        <div className="text-xs text-muted-foreground mt-1">of budget used</div>
        {overBudget && (
          <div className="text-[10px] font-semibold text-destructive mt-1 uppercase tracking-wider">Over budget</div>
        )}
        {warning && (
          <div className="text-[10px] font-semibold text-warning mt-1 uppercase tracking-wider">Almost there</div>
        )}
      </div>

      {/* Indicator pill — image 1 inspiration */}
      {safeBudget > 0 && pct > 0 && (
        <div
          className="absolute flex items-center justify-center rounded-full pointer-events-none"
          style={{
            width: stroke * 1.9,
            height: stroke * 1.5,
            left: cx - stroke * 0.95,
            top: cy - stroke * 0.75,
            background: "var(--gradient-primary)",
            boxShadow: "var(--shadow-glow)",
          }}
        >
          <svg width={stroke * 0.7} height={stroke * 0.7} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className="text-primary-foreground">
            <path d="M5 12h14M13 5l7 7-7 7" />
          </svg>
        </div>
      )}
    </div>
  );
}
