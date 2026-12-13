import Link from "next/link";
import { requireOnboardedUser } from "@/lib/auth";
import { getAdminSpots } from "@/lib/services/admin-service";
import { SpotsManager } from "./spots-manager";

export default async function AdminSpotsPage(): Promise<React.JSX.Element> {
  const user = await requireOnboardedUser();
  const res = await getAdminSpots(user);
  const spots = res.ok ? res.data : [];

  return (
    <section className="space-y-5">
      <Link href="/admin" className="inline-block text-sm text-[var(--text-muted)] hover:underline">
        ← Back to Admin
      </Link>
      <h1 className="font-mono text-2xl font-bold tracking-tight">Meeting Spots</h1>
      <SpotsManager spots={spots} />
    </section>
  );
}
