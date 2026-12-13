"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  confirmPaidAction,
  confirmReceivedAction,
  proposeMeetupAction,
  respondMeetupAction,
} from "@/app/(app)/listings/[id]/trade-actions";
import { CountdownChip } from "@/components/countdown-chip";
import { SpotPicker } from "@/components/spot-picker";
import type { ActiveMeetingSpotDto } from "@/lib/db/spots";
import type { TradeViewDto } from "@/lib/mappers/trade";

export function MeetupPanel({
  trade,
  spots,
  viewerId,
}: {
  trade: TradeViewDto;
  spots: ActiveMeetingSpotDto[];
  viewerId: string;
}): React.JSX.Element {
  const router = useRouter();
  const [selectedSpotId, setSelectedSpotId] = useState(trade.spot?.id ?? spots[0]?.id ?? "");
  const [meetAtLocal, setMeetAtLocal] = useState("");
  const [showCounter, setShowCounter] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isBuyer = viewerId === trade.buyerId;
  const isSeller = viewerId === trade.sellerId;
  const isCounterparty = trade.proposedBy !== null && trade.proposedBy !== viewerId;

  async function handlePropose(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setIsPending(true);
    try {
      const iso = new Date(meetAtLocal).toISOString();
      const res = await proposeMeetupAction({
        tradeId: trade.id,
        listingId: trade.listingId,
        spotId: selectedSpotId,
        meetAt: iso,
      });
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      router.refresh();
    } catch {
      setError("Enter a valid meetup date and time");
    } finally {
      setIsPending(false);
    }
  }

  async function handleRespond(decision: "accept" | "counter"): Promise<void> {
    setError(null);
    setIsPending(true);
    try {
      const res = await respondMeetupAction({
        tradeId: trade.id,
        listingId: trade.listingId,
        decision,
        ...(decision === "counter"
          ? { spotId: selectedSpotId, meetAt: new Date(meetAtLocal).toISOString() }
          : {}),
      });
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setShowCounter(false);
      router.refresh();
    } catch {
      setError("Enter a valid meetup date and time");
    } finally {
      setIsPending(false);
    }
  }

  async function handleConfirm(kind: "received" | "paid"): Promise<void> {
    setError(null);
    setIsPending(true);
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
      setIsPending(false);
    }
  }

  const canConfirmNow =
    trade.status === "meetup_confirmed" &&
    (!trade.meetAt || new Date(trade.meetAt).getTime() <= Date.now());

  return (
    <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-mono text-sm font-semibold uppercase tracking-wide">
          Trade Status: {trade.status.replace("_", " ")}
        </h2>
        <CountdownChip expiresAt={trade.expiresAt} />
      </div>

      {error ? (
        <p role="alert" aria-live="polite" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}

      {trade.status === "grabbed" && isBuyer ? (
        <form onSubmit={(e) => void handlePropose(e)} className="space-y-4">
          <p className="text-xs text-[var(--text-muted)]">
            Choose a campus meeting spot and time (next 7 days, 08:00–18:00 IST).
          </p>
          <SpotPicker spots={spots} selectedSpotId={selectedSpotId} onSelect={setSelectedSpotId} />
          <div className="space-y-1">
            <label htmlFor="meetup-datetime" className="block text-xs font-medium">
              Date & Time
            </label>
            <input
              id="meetup-datetime"
              type="datetime-local"
              required
              value={meetAtLocal}
              onChange={(e) => setMeetAtLocal(e.target.value)}
              className="min-h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={isPending || !selectedSpotId}
            className="min-h-11 w-full rounded-lg bg-[var(--accent-primary)] px-4 text-sm font-medium text-white disabled:opacity-60"
          >
            {isPending ? "Sending..." : "Propose meetup"}
          </button>
        </form>
      ) : null}

      {trade.status === "grabbed" && isSeller ? (
        <p className="text-sm text-[var(--text-muted)]">
          Reserved by {trade.counterparty.fullName}. Waiting for them to propose a meetup spot and time.
        </p>
      ) : null}

      {trade.status === "meetup_proposed" ? (
        <div className="space-y-3">
          <div className="text-sm">
            <p className="font-medium">Spot: {trade.spot?.name ?? "—"}</p>
            <p className="text-xs text-[var(--text-muted)]">
              Time:{" "}
              {trade.meetAt
                ? new Date(trade.meetAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })
                : "—"}
            </p>
          </div>

          {isCounterparty ? (
            <div className="space-y-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => void handleRespond("accept")}
                  className="min-h-11 flex-1 rounded-lg bg-[var(--accent-primary)] px-4 text-sm font-medium text-white disabled:opacity-60"
                >
                  Accept meetup
                </button>
                {isSeller && !trade.counterUsed ? (
                  <button
                    type="button"
                    onClick={() => setShowCounter((prev) => !prev)}
                    className="min-h-11 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-sm font-medium"
                  >
                    Counter
                  </button>
                ) : null}
              </div>

              {showCounter ? (
                <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
                  <SpotPicker
                    spots={spots}
                    selectedSpotId={selectedSpotId}
                    onSelect={setSelectedSpotId}
                  />
                  <input
                    type="datetime-local"
                    aria-label="Counter meetup date and time"
                    value={meetAtLocal}
                    onChange={(e) => setMeetAtLocal(e.target.value)}
                    className="min-h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
                  />
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => void handleRespond("counter")}
                    className="min-h-11 w-full rounded-lg bg-[var(--accent-secondary)] px-4 text-sm font-medium text-[#101116] disabled:opacity-60"
                  >
                    Send counter-proposal
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">
              Waiting for the other party to accept or counter.
            </p>
          )}
        </div>
      ) : null}

      {trade.status === "meetup_confirmed" ? (
        <div className="space-y-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm">
          <p className="font-semibold text-emerald-700 dark:text-emerald-300">
            Meetup Confirmed
          </p>
          <p>Spot: {trade.spot?.name ?? "—"}</p>
          <p className="text-xs text-[var(--text-muted)]">
            When:{" "}
            {trade.meetAt
              ? new Date(trade.meetAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })
              : "—"}
          </p>
          <div className="border-t border-emerald-500/20 pt-2">
            <p className="font-medium">
              {isBuyer ? "Seller" : "Buyer"}: {trade.counterparty.fullName}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Roll {trade.counterparty.rollNo} · {trade.counterparty.branchCode} Y
              {trade.counterparty.year}
            </p>
            {trade.counterparty.phone ? (
              <p className="mt-1 font-mono text-sm font-semibold">
                Phone: {trade.counterparty.phone}
              </p>
            ) : null}
          </div>

          {canConfirmNow ? (
            <div className="pt-2">
              {isBuyer ? (
                <button
                  type="button"
                  disabled={isPending || trade.buyerReceivedAt !== null}
                  onClick={() => void handleConfirm("received")}
                  className="min-h-11 w-full rounded-lg bg-[var(--accent-primary)] px-4 text-sm font-medium text-white disabled:opacity-60"
                >
                  {trade.buyerReceivedAt ? "Received confirmed ✓" : isPending ? "Saving..." : "Received"}
                </button>
              ) : null}
              {isSeller ? (
                <button
                  type="button"
                  disabled={isPending || trade.sellerPaidAt !== null}
                  onClick={() => void handleConfirm("paid")}
                  className="min-h-11 w-full rounded-lg bg-[var(--accent-primary)] px-4 text-sm font-medium text-white disabled:opacity-60"
                >
                  {trade.sellerPaidAt ? "Paid confirmed ✓" : isPending ? "Saving..." : "Paid"}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
