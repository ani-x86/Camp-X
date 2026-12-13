import Image from "next/image";
import Link from "next/link";
import { CATEGORY_LABELS, CONDITION_LABELS, formatInr } from "@/lib/listing-labels";
import type { ListingCardDto } from "@/lib/mappers/listing";

export function ListingCard({
  listing,
  priority = false,
}: {
  listing: ListingCardDto;
  priority?: boolean;
}): React.JSX.Element {
  return (
    <Link
      href={`/listings/${listing.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-colors hover:border-[var(--accent-primary)]"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--bg-elevated)]">
        {listing.thumbnailUrl ? (
          <Image
            src={listing.thumbnailUrl}
            alt={listing.title}
            fill
            priority={priority}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-200 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
            No image
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between gap-2 p-4">
        <div className="space-y-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="line-clamp-1 font-medium text-[var(--text-primary)]">{listing.title}</h2>
            <span className="shrink-0 font-mono text-sm font-bold text-[var(--accent-primary)]">
              {formatInr(listing.price)}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs text-[var(--text-muted)]">
            <span className="rounded bg-[var(--bg-elevated)] px-2 py-0.5">
              {CATEGORY_LABELS[listing.category]}
            </span>
            <span className="rounded bg-[var(--bg-elevated)] px-2 py-0.5">
              {CONDITION_LABELS[listing.condition]}
            </span>
          </div>
        </div>

        <p className="text-xs text-[var(--text-muted)]">
          {listing.sellerName} · {listing.sellerBranchCode} Y{listing.sellerYear}
        </p>
      </div>
    </Link>
  );
}
