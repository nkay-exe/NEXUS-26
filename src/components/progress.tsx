export function ProgressBar({ value, total, label }: { value: number; total: number; label: string }) {
  const pct = total === 0 ? 0 : Math.round((value / total) * 100);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between text-sm text-muted">
        <span>{label}</span>
        <span className="font-mono text-xs">
          {value} of {total}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={value}
        className="h-1.5 overflow-hidden rounded-full bg-line"
      >
        <div className="h-full rounded-full bg-gradient-to-r from-accent to-ok shadow-[0_0_10px_var(--accent)]" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
