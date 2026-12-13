"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { resolveDisputeAction } from "@/app/(app)/admin/actions";
import type { DisputedTradeRow } from "@/lib/db/admin";
import { formatInr } from "@/lib/listing-labels";

export function DisputesQueue({ disputes }: { disputes: DisputedTradeRow[] }): React.JSX.Element {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleResolve(tradeId: string, resolution: "complete" | "cancel"): Promise<void> {
    setError(null);
    setPendingId(tradeId);
    try {
      const res = await resolveDisputeAction({
        tradeId,
        resolution,
        note: `Admin resolved as ${resolution}`,
      });
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      router.refresh();
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="space-y-4">
      {error ? (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}

      {disputes.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
          No open disputes.
        </div>
      ) : (
        <div className="space-y-3">
          {disputes.map((trade) => (
            <div
              key={trade.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <p className="font-medium">
                  {trade.listing.title} ({formatInr(trade.listing.price)})
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Buyer confirmed: {trade.buyerReceivedAt ? "Yes" : "No"} · Seller confirmed:{" "}
                  {trade.sellerPaidAt ? "Yes" : "No"}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={pendingId === trade.id}
                  onClick={() => void handleResolve(trade.id, "complete")}
                  className="min-h-11 rounded-lg bg-[var(--accent-primary)] px-3 text-xs font-medium text-white disabled:opacity-60"
                >
                  Force complete
                </button>
                <button
                  type="button"
                  disabled={pendingId === trade.id}
                  onClick={() => void handleResolve(trade.id, "cancel")}
                  className="min-h-11 rounded-lg border border-[var(--border-subtle)] px-3 text-xs font-medium disabled:opacity-60"
                >
                  Cancel & re-list
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
