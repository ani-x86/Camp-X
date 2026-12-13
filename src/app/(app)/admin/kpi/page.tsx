import Link from "next/link";
import { getKpiSummary } from "@/lib/kpi";

const KPI_LABELS: Array<{ key: keyof Awaited<ReturnType<typeof getKpiSummary>>; label: string }> = [
  { key: "onboarding_completed", label: "Onboarding completed" },
  { key: "listing_created", label: "Listings created" },
  { key: "grab", label: "Grabs" },
  { key: "leave", label: "Leaves" },
  { key: "meetup_confirmed", label: "Meetups confirmed" },
  { key: "trade_completed", label: "Trades completed" },
  { key: "trade_expired", label: "Trades expired" },
];

export default async function AdminKpiPage(): Promise<React.JSX.Element> {
  const summary = await getKpiSummary(30);

  return (
    <section className="space-y-5">
      <Link href="/admin" className="inline-block text-sm text-[var(--text-muted)] hover:underline">
        ← Back to Admin
      </Link>
      <header className="space-y-1">
        <h1 className="font-mono text-2xl font-bold tracking-tight">Pilot KPIs (Last 30 Days)</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Privacy-light event counts only — no personal data is recorded.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {KPI_LABELS.map((item) => (
          <div
            key={item.key}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
          >
            <p className="text-xs font-medium text-[var(--text-muted)]">{item.label}</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[var(--accent-primary)]">
              {summary[item.key]}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
