"use client";

import { Heart } from "lucide-react";
import { useState } from "react";
import { toggleWishlistAction } from "@/app/(app)/listings/[id]/trade-actions";

export function WishlistButton({
  listingId,
  initialSaved,
}: {
  listingId: string;
  initialSaved: boolean;
}): React.JSX.Element {
  const [saved, setSaved] = useState(initialSaved);
  const [isPending, setIsPending] = useState(false);

  async function handleToggle(): Promise<void> {
    setIsPending(true);
    try {
      const res = await toggleWishlistAction(listingId);
      setSaved(res.saved);
    } finally {
      setIsPending(false);
    }
  }

  return (
    <button
      type="button"
      disabled={isPending}
      aria-pressed={saved}
      onClick={() => void handleToggle()}
      className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-sm font-medium hover:bg-[var(--bg-elevated)] disabled:opacity-60"
    >
      <Heart
        className={`h-4 w-4 ${saved ? "fill-[var(--accent-primary)] text-[var(--accent-primary)]" : ""}`}
        strokeWidth={1.75}
      />
      <span>{saved ? "Saved" : "Save"}</span>
    </button>
  );
}
