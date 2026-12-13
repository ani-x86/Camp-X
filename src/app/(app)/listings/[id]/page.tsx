import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GrabButton } from "@/components/grab-button";
import { ListingCard } from "@/components/listing-card";
import { MeetupPanel } from "@/components/meetup-panel";
import { ReportButton } from "@/components/report-button";
import { WishlistButton } from "@/components/wishlist-button";
import { requireOnboardedUser } from "@/lib/auth";
import { canEditOrRemoveListing } from "@/lib/authz";
import { writeAuditLog } from "@/lib/db/admin";
import { findPriceStatByCategory, findSimilarAvailableListings } from "@/lib/db/price-stats";
import { getActiveMeetingSpots } from "@/lib/db/spots";
import { findActiveTradeForListing } from "@/lib/db/trades";
import { isListingWishlisted } from "@/lib/db/wishlist";
import { CATEGORY_LABELS, CONDITION_LABELS, formatInr } from "@/lib/listing-labels";
import { toListingCardDto } from "@/lib/mappers/listing";
import { toTradeView } from "@/lib/mappers/trade";
import { getListingDetail } from "@/lib/services/listing-service";
import { ListingActionsBar } from "./listing-actions-bar";

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<React.JSX.Element> {
  const user = await requireOnboardedUser();
  const { id } = await params;

  const [result, activeTradeRow, spots, savedInWishlist] = await Promise.all([
    getListingDetail(user, id),
    findActiveTradeForListing(id),
    getActiveMeetingSpots(),
    isListingWishlisted(user.id, id),
  ]);

  if (!result.ok) {
    notFound();
  }

  const listing = result.data;
  const [priceHint, similarRows] = await Promise.all([
    findPriceStatByCategory(listing.category),
    findSimilarAvailableListings(listing.id, listing.category, 4),
  ]);
  const similarItems = similarRows.map(toListingCardDto);
  const isSeller = listing.sellerId === user.id;
  const canEdit = canEditOrRemoveListing(
    user,
    { id: listing.id, sellerId: listing.sellerId, status: listing.status },
    listing.activeTradeId !== null,
  );
  const activeTrade = activeTradeRow ? toTradeView(activeTradeRow, user) : null;
  const isTradeParticipant =
    activeTrade !== null && (activeTrade.buyerId === user.id || activeTrade.sellerId === user.id);

  if (user.role === "admin" && activeTrade && !isTradeParticipant) {
    await writeAuditLog(user.id, "admin.phone_reveal", `trade:${activeTrade.id}`);
  }

  return (
    <section className="space-y-6">
      <Link href="/dashboard" className="inline-block text-sm text-[var(--text-muted)] hover:underline">
        ← Back to Dashboard
      </Link>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="grid gap-3">
          {listing.images.map((img, idx) => (
            <div
              key={img.id}
              className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
            >
              <Image
                src={img.thumbUrl}
                alt={`${listing.title} photo ${idx + 1}`}
                fill
                priority={idx === 0}
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            </div>
          ))}
        </div>

        <div className="space-y-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2 text-xs text-[var(--text-muted)]">
              <span className="rounded bg-[var(--bg-elevated)] px-2.5 py-1">
                {CATEGORY_LABELS[listing.category]}
              </span>
              <span className="rounded bg-[var(--bg-elevated)] px-2.5 py-1">
                {CONDITION_LABELS[listing.condition]}
              </span>
            </div>
            <h1 className="font-mono text-2xl font-bold">{listing.title}</h1>
            <p className="font-mono text-2xl font-bold text-[var(--accent-primary)]">
              {formatInr(listing.price)}
            </p>
            {priceHint ? (
              <p className="text-xs text-[var(--text-muted)]">
                Typical {CATEGORY_LABELS[listing.category]} price: {formatInr(priceHint.p25)}–
                {formatInr(priceHint.p75)} (median {formatInr(priceHint.median)})
              </p>
            ) : null}
          </div>

          {listing.description ? (
            <p className="whitespace-pre-line text-sm text-[var(--text-muted)]">
              {listing.description}
            </p>
          ) : null}

          <div className="border-t border-[var(--border-subtle)] pt-4 text-sm">
            <p className="font-medium">Seller: {listing.sellerName}</p>
            <p className="text-xs text-[var(--text-muted)]">
              {listing.sellerBranchName} ({listing.sellerBranchCode}) · Year {listing.sellerYear}
            </p>
          </div>

          <GrabButton
            listingId={listing.id}
            isSeller={isSeller}
            listingStatus={listing.status}
            activeTrade={activeTrade}
            viewerId={user.id}
          />

          {isTradeParticipant && activeTrade ? (
            <MeetupPanel trade={activeTrade} spots={spots} viewerId={user.id} />
          ) : null}

          {!isSeller ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <WishlistButton listingId={listing.id} initialSaved={savedInWishlist} />
              <ReportButton listingId={listing.id} />
            </div>
          ) : null}

          {canEdit ? (
            <ListingActionsBar
              listing={{
                id: listing.id,
                title: listing.title,
                description: listing.description,
                category: listing.category,
                condition: listing.condition,
                price: listing.price,
                images: listing.images.map((img) => ({
                  cloudinaryPublicId: img.cloudinaryPublicId,
                  url: img.url,
                })),
              }}
            />
          ) : null}
        </div>
      </div>

      {similarItems.length > 0 ? (
        <div className="space-y-3 pt-4">
          <h2 className="font-mono text-lg font-bold">Similar items</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {similarItems.map((item) => (
              <ListingCard key={item.id} listing={item} />
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
