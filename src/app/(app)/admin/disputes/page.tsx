import Link from "next/link";
import { requireOnboardedUser } from "@/lib/auth";
import { getAdminDisputes } from "@/lib/services/admin-service";
import { DisputesQueue } from "./disputes-queue";

export default async function AdminDisputesPage(): Promise<React.JSX.Element> {
  const user = await requireOnboardedUser();
  const res = await getAdminDisputes(user);
  const disputes = res.ok ? res.data : [];

  return (
    <section className="space-y-5">
      <Link href="/admin" className="inline-block text-sm text-[var(--text-muted)] hover:underline">
        ← Back to Admin
      </Link>
      <h1 className="font-mono text-2xl font-bold tracking-tight">Disputes</h1>
      <DisputesQueue disputes={disputes} />
    </section>
  );
}
