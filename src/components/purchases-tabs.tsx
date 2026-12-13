"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { confirmPaidAction, confirmReceivedAction } from "@/app/(app)/listings/[id]/trade-actions";
import { CountdownChip } from "@/components/countdown-chip";
import { formatInr } from "@/lib/listing-labels";
import type { TradeViewDto } from "@/lib/mappers/trade";
import type { TradesTab } from "@/lib/validators/trade";

export function PurchasesTabs({
  activeTrades,
  historyTrades,
  salesTrades,
  viewerId,
}: {
  activeTrades: TradeViewDto[];
  historyTrades: TradeViewDto[];
  salesTrades: TradeViewDto[];
  viewerId: string;
}): React.JSX.Element {
  const router = useRouter();
  const [tab, setTab] = useState<TradesTab>("active");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const items =
    tab === "active" ? activeTrades : tab === "history" ? historyTrades : salesTrades;

  async function handleConfirm(trade: TradeViewDto, kind: "received" | "paid"): Promise<void> {
    setError(null);
    setPendingId(trade.id);
    try {
      const res =
        kind === "received"
          ? await confirmReceivedAction(trade.id, trade.listingId)
          : await confirmPaidAction(trade.id, trade.listingId);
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
    <div className="space-y-5">
      <div role="tablist" aria-label="Trade views" className="flex gap-2">
        {(
          [
            { key: "active", label: `Active (${activeTrades.length})` },
            { key: "history", label: `History (${historyTrades.length})` },
            { key: "sales", label: `Sales (${salesTrades.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key)}
            className={`min-h-11 rounded-lg px-4 text-sm font-medium transition-colors ${
              tab === item.key
                ? "bg-[var(--accent-primary)] text-white"
                : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error ? (
        <p role="alert" aria-live="polite" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}

      {items.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
          No trades in this tab yet.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((trade) => {
            const isBuyer = trade.buyerId === viewerId;
            const isSeller = trade.sellerId === viewerId;
            const canConfirm =
              trade.status === "meetup_confirmed" &&
              (!trade.meetAt || new Date(trade.meetAt).getTime() <= Date.now());

            return (
              <article
                key={trade.id}
                className="flex flex-col gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-4">
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-[var(--bg-elevated)]">
                    {trade.listingThumbUrl ? (
                      <Image
                        src={trade.listingThumbUrl}
                        alt={trade.listingTitle}
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    ) : null}
                  </div>

                  <div className="space-y-1">
                    <Link
                      href={`/listings/${trade.listingId}`}
                      className="font-medium hover:underline"
                    >
                      {trade.listingTitle}
                    </Link>
                    <p className="font-mono text-sm font-bold text-[var(--accent-primary)]">
                      {formatInr(trade.listingPrice)}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Status: <span className="font-medium">{trade.status.replace("_", " ")}</span>
                      {trade.spot ? ` · ${trade.spot.name}` : ""}
                      {trade.meetAt
                        ? ` · ${new Date(trade.meetAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}`
                        : ""}
                    </p>
                    <CountdownChip expiresAt={trade.expiresAt} />
                    <p className="text-xs text-[var(--text-muted)]">
                      {isBuyer ? "Seller" : "Buyer"}: {trade.counterparty.fullName} (
                      {trade.counterparty.branchCode} Y{trade.counterparty.year})
                      {trade.counterparty.phone ? ` · ${trade.counterparty.phone}` : ""}
                    </p>
                  </div>
                </div>

                {canConfirm ? (
                  <div className="shrink-0">
                    {isBuyer ? (
                      <button
                        type="button"
                        disabled={pendingId === trade.id || trade.buyerReceivedAt !== null}
                        onClick={() => void handleConfirm(trade, "received")}
                        className="min-h-11 rounded-lg bg-[var(--accent-primary)] px-4 text-sm font-medium text-white disabled:opacity-60"
                      >
                        {trade.buyerReceivedAt ? "Received ✓" : "Received"}
                      </button>
                    ) : null}
                    {isSeller ? (
                      <button
                        type="button"
                        disabled={pendingId === trade.id || trade.sellerPaidAt !== null}
                        onClick={() => void handleConfirm(trade, "paid")}
                        className="min-h-11 rounded-lg bg-[var(--accent-primary)] px-4 text-sm font-medium text-white disabled:opacity-60"
                      >
                        {trade.sellerPaidAt ? "Paid ✓" : "Paid"}
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
