"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { takedownListingAction } from "@/app/(app)/admin/actions";
import type { OpenReportRow } from "@/lib/db/admin";

export function ReportsQueue({ reports }: { reports: OpenReportRow[] }): React.JSX.Element {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleTakedown(listingId: string): Promise<void> {
    setError(null);
    setPendingId(listingId);
    try {
      const res = await takedownListingAction({
        listingId,
        reason: "Removed by admin after report review",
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

      {reports.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
          No open reports.
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((report) => (
            <div
              key={report.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <p className="font-medium">{report.listing.title}</p>
                <p className="text-xs text-[var(--text-muted)]">Reason: {report.reason}</p>
              </div>
              <button
                type="button"
                disabled={pendingId === report.listingId}
                onClick={() => void handleTakedown(report.listingId)}
                className="min-h-11 shrink-0 rounded-lg bg-red-600 px-4 text-sm font-medium text-white disabled:opacity-60"
              >
                {pendingId === report.listingId ? "Removing..." : "Takedown listing"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
