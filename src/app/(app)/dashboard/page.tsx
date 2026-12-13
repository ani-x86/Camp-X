import { ListingFeed } from "@/components/listing-feed";
import { requireOnboardedUser } from "@/lib/auth";
import { COLLEGE_DISPLAY_NAME } from "@/lib/constants";
import { getDashboardListings } from "@/lib/services/listing-service";

export default async function DashboardPage(): Promise<React.JSX.Element> {
  const user = await requireOnboardedUser();
  const feedResult = await getDashboardListings(user, { limit: 20 });
  const initialItems = feedResult.ok ? feedResult.data.items : [];
  const initialNextCursor = feedResult.ok ? feedResult.data.nextCursor : null;

  return (
    <section className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-mono text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Available campus listings at {COLLEGE_DISPLAY_NAME}.
        </p>
      </header>

      <ListingFeed initialItems={initialItems} initialNextCursor={initialNextCursor} />
    </section>
  );
}
