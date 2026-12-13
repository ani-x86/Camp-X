"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { grabListingAction, leaveTradeAction } from "@/app/(app)/listings/[id]/trade-actions";
import type { TradeViewDto } from "@/lib/mappers/trade";

export function GrabButton({
  listingId,
  isSeller,
  listingStatus,
  activeTrade,
  viewerId,
}: {
  listingId: string;
  isSeller: boolean;
  listingStatus: string;
  activeTrade: TradeViewDto | null;
  viewerId: string;
}): React.JSX.Element | null {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCancelReason, setShowCancelReason] = useState(false);
  const [reason, setReason] = useState("");

  if (isSeller) {
    return null;
  }

  const isActiveBuyer =
    activeTrade !== null &&
    activeTrade.buyerId === viewerId &&
    (activeTrade.status === "grabbed" ||
      activeTrade.status === "meetup_proposed" ||
      activeTrade.status === "meetup_confirmed");

  if (!isActiveBuyer && listingStatus !== "available") {
    return null;
  }

  async function handleGrab(): Promise<void> {
    setError(null);
    setIsPending(true);
    try {
      const res = await grabListingAction(listingId);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      router.refresh();
    } finally {
      setIsPending(false);
    }
  }

  async function handleLeave(): Promise<void> {
    if (!activeTrade) {
      return;
    }
    if (activeTrade.status === "meetup_confirmed" && !showCancelReason) {
      setShowCancelReason(true);
      return;
    }
    setError(null);
    setIsPending(true);
    try {
      const res = await leaveTradeAction(
        activeTrade.id,
        listingId,
        showCancelReason ? reason : undefined,
      );
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setShowCancelReason(false);
      router.refresh();
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="space-y-2">
      {error ? (
        <p role="alert" aria-live="polite" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}

      {showCancelReason ? (
        <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
          <label htmlFor="cancel-reason" className="block text-xs font-medium">
            Reason for cancelling confirmed meetup
          </label>
          <input
            id="cancel-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Schedule conflict"
            className="min-h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={() => void handleLeave()}
              className="min-h-11 rounded-lg bg-red-600 px-4 text-sm font-medium text-white disabled:opacity-60"
            >
              {isPending ? "Leaving..." : "Confirm Leave"}
            </button>
            <button
              type="button"
              onClick={() => setShowCancelReason(false)}
              className="min-h-11 rounded-lg border border-[var(--border-subtle)] px-4 text-sm"
            >
              Back
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={isPending}
          onClick={() => void (isActiveBuyer ? handleLeave() : handleGrab())}
          className={`min-h-11 w-full rounded-lg px-5 text-sm font-medium transition-opacity disabled:opacity-60 ${
            isActiveBuyer
              ? "border border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400"
              : "bg-[var(--accent-primary)] text-white"
          }`}
        >
          {isPending ? "Updating..." : isActiveBuyer ? "Leave" : "Grab"}
        </button>
      )}
    </div>
  );
}
