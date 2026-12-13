import Link from "next/link";

const ADMIN_SECTIONS = [
  { href: "/admin/spots", title: "Meeting Spots", desc: "Add, enable, or disable pickup locations" },
  { href: "/admin/reports", title: "Reports Queue", desc: "Review reported listings and take down violations" },
  { href: "/admin/disputes", title: "Disputes", desc: "Resolve trades with one-sided confirmation after 72h" },
  { href: "/admin/audit", title: "Audit Log", desc: "Read-only record of admin actions" },
  { href: "/admin/kpi", title: "Pilot KPIs", desc: "Privacy-light 30-day marketplace event counts" },
];

export default function AdminHomePage(): React.JSX.Element {
  return (
    <section className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-mono text-2xl font-bold tracking-tight">Admin Console</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Manage campus meeting spots, safety reports, disputes, and audit logs.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        {ADMIN_SECTIONS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--accent-primary)]"
          >
            <h2 className="font-mono text-base font-semibold">{item.title}</h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">{item.desc}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
