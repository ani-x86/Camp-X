"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { removeListingAction } from "@/app/(app)/dashboard/actions";
import type { SellDrawerInitialListing } from "@/components/sell-drawer";

const SellDrawer = dynamic(
  () => import("@/components/sell-drawer").then((mod) => mod.SellDrawer),
  { ssr: false },
);

export function ListingActionsBar({
  listing,
}: {
  listing: SellDrawerInitialListing;
}): React.JSX.Element {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRemove(): Promise<void> {
    setError(null);
    setIsRemoving(true);
    try {
      const res = await removeListingAction(listing.id);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } finally {
      setIsRemoving(false);
    }
  }

  return (
    <div className="space-y-2">
      {error ? (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => setEditOpen(true)}
          className="min-h-11 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-sm font-medium hover:bg-[var(--bg-elevated)]"
        >
          Edit listing
        </button>
        <button
          type="button"
          disabled={isRemoving}
          onClick={() => void handleRemove()}
          className="min-h-11 rounded-lg border border-red-500/40 bg-red-500/10 px-4 text-sm font-medium text-red-600 dark:text-red-400 disabled:opacity-60"
        >
          {isRemoving ? "Removing..." : "Remove listing"}
        </button>
      </div>

      <SellDrawer
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSaved={() => router.refresh()}
        initialListing={listing}
      />
    </div>
  );
}
