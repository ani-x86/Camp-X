import Link from "next/link";
import { requireOnboardedUser } from "@/lib/auth";
import { getAdminAuditLogs } from "@/lib/services/admin-service";

export default async function AdminAuditPage(): Promise<React.JSX.Element> {
  const user = await requireOnboardedUser();
  const res = await getAdminAuditLogs(user);
  const logs = res.ok ? res.data : [];

  return (
    <section className="space-y-5">
      <Link href="/admin" className="inline-block text-sm text-[var(--text-muted)] hover:underline">
        ← Back to Admin
      </Link>
      <h1 className="font-mono text-2xl font-bold tracking-tight">Audit Log</h1>

      <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
            <tr>
              <th className="p-3">Time (IST)</th>
              <th className="p-3">Action</th>
              <th className="p-3">Target</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((entry) => (
              <tr key={entry.id} className="border-b border-[var(--border-subtle)] last:border-0">
                <td className="p-3 whitespace-nowrap">
                  {entry.createdAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                </td>
                <td className="p-3 font-mono">{entry.action}</td>
                <td className="p-3">{entry.target ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
