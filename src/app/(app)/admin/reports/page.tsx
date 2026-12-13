import Link from "next/link";
import { requireOnboardedUser } from "@/lib/auth";
import { getAdminReports } from "@/lib/services/admin-service";
import { ReportsQueue } from "./reports-queue";

export default async function AdminReportsPage(): Promise<React.JSX.Element> {
  const user = await requireOnboardedUser();
  const res = await getAdminReports(user);
  const reports = res.ok ? res.data : [];

  return (
    <section className="space-y-5">
      <Link href="/admin" className="inline-block text-sm text-[var(--text-muted)] hover:underline">
        ← Back to Admin
      </Link>
      <h1 className="font-mono text-2xl font-bold tracking-tight">Reports Queue</h1>
      <ReportsQueue reports={reports} />
    </section>
  );
}
