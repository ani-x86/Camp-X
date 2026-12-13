"use client";

import { Plus, Search } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ListingCard } from "@/components/listing-card";
import { CATEGORY_LABELS } from "@/lib/listing-labels";
import type { ListingCardDto } from "@/lib/mappers/listing";
import { LISTING_CATEGORIES, type ListingCategoryValue } from "@/lib/validators/listing";

const SellDrawer = dynamic(
  () => import("@/components/sell-drawer").then((mod) => mod.SellDrawer),
  { ssr: false },
);

export function ListingFeed({
  initialItems,
  initialNextCursor,
}: {
  initialItems: ListingCardDto[];
  initialNextCursor: string | null;
}): React.JSX.Element {
  const router = useRouter();
  const [items, setItems] = useState<ListingCardDto[]>(initialItems);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<ListingCategoryValue | "">("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sellOpen, setSellOpen] = useState(false);
  const isFirstMount = useRef(true);
  const abortRef = useRef<AbortController | null>(null);

  const fetchFeed = useCallback(
    async (cursor?: string) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (cursor) {
        setIsLoadingMore(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set("q", search.trim());
        if (category) params.set("category", category);
        if (minPrice.trim()) params.set("min", minPrice.trim());
        if (maxPrice.trim()) params.set("max", maxPrice.trim());
        if (cursor) params.set("cursor", cursor);

        const res = await fetch(`/api/listings?${params.toString()}`, {
          signal: controller.signal,
        });
        const json = (await res.json()) as {
          ok: boolean;
          data?: { items: ListingCardDto[]; nextCursor: string | null };
          error?: { message: string };
        };
        if (!res.ok || !json.ok || !json.data) {
          throw new Error(json.error?.message ?? "Failed to load listings");
        }
        const nextItems = json.data.items;
        setItems((prev) => (cursor ? [...prev, ...nextItems] : nextItems));
        setNextCursor(json.data.nextCursor);
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError(err instanceof Error ? err.message : "Unable to load listings");
      } finally {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    },
    [search, category, minPrice, maxPrice],
  );

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void fetchFeed();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchFeed]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            strokeWidth={1.75}
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search books, calculators, lab coats..."
            aria-label="Search listings"
            className="min-h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-9 pr-3 text-sm outline-none focus:border-[var(--accent-primary)]"
          />
        </div>

        <div className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            placeholder="Min ₹"
            aria-label="Minimum price"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            className="min-h-11 w-24 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
          />
          <input
            type="number"
            min={0}
            placeholder="Max ₹"
            aria-label="Maximum price"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="min-h-11 w-24 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
          />
          <button
            type="button"
            onClick={() => setSellOpen(true)}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 text-sm font-medium text-white"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            <span>Sell item</span>
          </button>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setCategory("")}
          className={`min-h-9 shrink-0 rounded-full px-3 text-xs font-medium transition-colors ${
            category === ""
              ? "bg-[var(--accent-primary)] text-white"
              : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
          }`}
        >
          All
        </button>
        {LISTING_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`min-h-9 shrink-0 rounded-full px-3 text-xs font-medium transition-colors ${
              category === cat
                ? "bg-[var(--accent-primary)] text-white"
                : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
            }`}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-center"
        >
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          <button
            type="button"
            onClick={() => void fetchFeed()}
            className="min-h-11 rounded-lg bg-[var(--accent-primary)] px-4 text-sm font-medium text-white"
          >
            Retry
          </button>
        </div>
      ) : null}

      {isLoading ? (
        <div aria-busy="true" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-72 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
            />
          ))}
        </div>
      ) : items.length === 0 && !error ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center">
          <p className="font-mono text-base font-semibold">No listings match your filters</p>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Try clearing your search or be the first to sell something on campus.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, idx) => (
            <ListingCard key={item.id} listing={item} priority={idx < 3} />
          ))}
        </div>
      )}

      {nextCursor && !isLoading ? (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            disabled={isLoadingMore}
            onClick={() => void fetchFeed(nextCursor)}
            className="min-h-11 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 text-sm font-medium hover:bg-[var(--bg-elevated)] disabled:opacity-60"
          >
            {isLoadingMore ? "Loading..." : "Load more"}
          </button>
        </div>
      ) : null}

      <SellDrawer
        open={sellOpen}
        onClose={() => setSellOpen(false)}
        onSaved={() => {
          void fetchFeed();
          router.refresh();
        }}
      />
    </div>
  );
}
