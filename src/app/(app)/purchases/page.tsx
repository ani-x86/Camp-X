import { PurchasesTabs } from "@/components/purchases-tabs";
import { requireOnboardedUser } from "@/lib/auth";
import { getUserTrades } from "@/lib/services/trade-service";

export default async function PurchasesPage(): Promise<React.JSX.Element> {
  const user = await requireOnboardedUser();
  const [activeRes, historyRes, salesRes] = await Promise.all([
    getUserTrades(user, "active"),
    getUserTrades(user, "history"),
    getUserTrades(user, "sales"),
  ]);

  return (
    <section className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-mono text-2xl font-bold tracking-tight">Purchases</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Track active grabs, past purchases, and items you sold.
        </p>
      </header>

      <PurchasesTabs
        activeTrades={activeRes.ok ? activeRes.data : []}
        historyTrades={historyRes.ok ? historyRes.data : []}
        salesTrades={salesRes.ok ? salesRes.data : []}
        viewerId={user.id}
      />
    </section>
  );
}
