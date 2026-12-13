export function formatCountdownLabel(expiresAtIso: string, nowMs: number = Date.now()): string {
  const diffMs = new Date(expiresAtIso).getTime() - nowMs;
  if (Number.isNaN(diffMs) || diffMs <= 0) {
    return "Expired";
  }
  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) {
    return `${hours}h ${minutes}m left`;
  }
  return `${Math.max(1, minutes)}m left`;
}

export function CountdownChip({ expiresAt }: { expiresAt: string | null }): React.JSX.Element | null {
  if (!expiresAt) {
    return null;
  }
  const label = formatCountdownLabel(expiresAt);
  const isExpired = label === "Expired";

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-xs font-medium ${
        isExpired
          ? "bg-red-500/15 text-red-600 dark:text-red-400"
          : "bg-[var(--accent-secondary)]/20 text-[var(--text-primary)]"
      }`}
    >
      {label}
    </span>
  );
}
