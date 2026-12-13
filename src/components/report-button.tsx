"use client";

import { Flag } from "lucide-react";
import { useState } from "react";
import { submitListingReportAction } from "@/app/(app)/admin/actions";

export function ReportButton({ listingId }: { listingId: string }): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setMessage(null);
    setIsPending(true);
    try {
      const res = await submitListingReportAction({ listingId, reason });
      if (!res.ok) {
        setMessage({ kind: "err", text: res.error.message });
        return;
      }
      setMessage({ kind: "ok", text: "Report submitted for admin review." });
      setOpen(false);
      setReason("");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="space-y-2">
      {message ? (
        <p
          role={message.kind === "err" ? "alert" : "status"}
          className={`text-xs ${
            message.kind === "err"
              ? "text-red-600 dark:text-red-400"
              : "text-emerald-600 dark:text-emerald-400"
          }`}
        >
          {message.text}
        </p>
      ) : null}

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-11 items-center gap-2 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <Flag className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Report listing</span>
        </button>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-2 rounded-lg border border-[var(--border-subtle)] p-3">
          <label htmlFor="report-reason" className="block text-xs font-medium">
            Why are you reporting this listing?
          </label>
          <textarea
            id="report-reason"
            required
            minLength={5}
            maxLength={500}
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 text-xs"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isPending}
              className="min-h-9 rounded-lg bg-[var(--accent-primary)] px-3 text-xs font-medium text-white disabled:opacity-60"
            >
              {isPending ? "Submitting..." : "Submit report"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-9 rounded-lg border border-[var(--border-subtle)] px-3 text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
