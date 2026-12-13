import {
  canCreateListing,
  canEditOrRemoveListing,
  canViewListing,
  type AuthzUser,
} from "@/lib/authz";
import {
  findAvailableListingsCursor,
  findListingDetailById,
  insertListingWithImages,
  softRemoveAvailableListing,
  updateAvailableListing,
  type ListingCardRow,
  type ListingDetailRow,
} from "@/lib/db/listings";
import {
  toListingCardDto,
  toListingDetailDto,
  type ListingCardDto,
  type ListingDetailDto,
} from "@/lib/mappers/listing";
import { err, ok, type ActionResult } from "@/lib/types/result";
import {
  createListingSchema,
  listingFeedQuerySchema,
  updateListingSchema,
  type CreateListingInput,
  type ListingFeedQuery,
  type UpdateListingInput,
} from "@/lib/validators/listing";

export interface ListingServiceDeps {
  findFeed: (query: ListingFeedQuery) => Promise<{ rows: ListingCardRow[]; nextCursor: string | null }>;
  findById: (id: string) => Promise<ListingDetailRow | null>;
  insert: (sellerId: string, input: CreateListingInput) => Promise<string>;
  update: (listingId: string, sellerId: string, input: UpdateListingInput) => Promise<boolean>;
  softRemove: (listingId: string, sellerId: string, isAdmin: boolean) => Promise<boolean>;
}

const defaultDeps: ListingServiceDeps = {
  findFeed: findAvailableListingsCursor,
  findById: findListingDetailById,
  insert: insertListingWithImages,
  update: updateAvailableListing,
  softRemove: softRemoveAvailableListing,
};

export async function getDashboardListings(
  viewer: AuthzUser,
  rawQuery: unknown,
  deps: ListingServiceDeps = defaultDeps,
): Promise<ActionResult<{ items: ListingCardDto[]; nextCursor: string | null }>> {
  if (!canCreateListing(viewer)) {
    return err("FORBIDDEN", "Complete onboarding to browse listings");
  }

  const parsed = listingFeedQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    return err("VALIDATION", "Invalid feed filter parameters");
  }

  const { rows, nextCursor } = await deps.findFeed(parsed.data);
  return ok({
    items: rows.map(toListingCardDto),
    nextCursor,
  });
}

export async function getListingDetail(
  viewer: AuthzUser,
  listingId: string,
  deps: ListingServiceDeps = defaultDeps,
): Promise<ActionResult<ListingDetailDto>> {
  const row = await deps.findById(listingId);
  if (!row) {
    return err("NOT_FOUND", "Listing not found");
  }

  const activeBuyerId = row.trades[0]?.buyerId ?? null;
  if (!canViewListing(viewer, { id: row.id, sellerId: row.sellerId, status: row.status }, activeBuyerId)) {
    return err("FORBIDDEN", "You cannot view this listing");
  }

  return ok(toListingDetailDto(row));
}

export async function createListing(
  actor: AuthzUser,
  rawInput: unknown,
  deps: ListingServiceDeps = defaultDeps,
): Promise<ActionResult<{ id: string }>> {
  if (!canCreateListing(actor)) {
    return err("FORBIDDEN", "You are not allowed to create listings");
  }

  const parsed = createListingSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid listing data";
    return err("VALIDATION", firstIssue);
  }

  const id = await deps.insert(actor.id, parsed.data);
  return ok({ id });
}

export async function updateListing(
  actor: AuthzUser,
  listingId: string,
  rawInput: unknown,
  deps: ListingServiceDeps = defaultDeps,
): Promise<ActionResult<{ id: string }>> {
  const existing = await deps.findById(listingId);
  if (!existing) {
    return err("NOT_FOUND", "Listing not found");
  }

  const hasActiveTrade = existing.trades.length > 0;
  if (
    !canEditOrRemoveListing(
      actor,
      { id: existing.id, sellerId: existing.sellerId, status: existing.status },
      hasActiveTrade,
    )
  ) {
    return err("FORBIDDEN", "Only available listings without an active trade can be edited");
  }

  const parsed = updateListingSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid listing update";
    return err("VALIDATION", firstIssue);
  }

  const okUpdate = await deps.update(listingId, existing.sellerId, parsed.data);
  if (!okUpdate) {
    return err("ALREADY_GRABBED", "Listing is no longer available to edit");
  }

  return ok({ id: listingId });
}

export async function removeListing(
  actor: AuthzUser,
  listingId: string,
  deps: ListingServiceDeps = defaultDeps,
): Promise<ActionResult<{ id: string }>> {
  const existing = await deps.findById(listingId);
  if (!existing) {
    return err("NOT_FOUND", "Listing not found");
  }

  const hasActiveTrade = existing.trades.length > 0;
  if (
    !canEditOrRemoveListing(
      actor,
      { id: existing.id, sellerId: existing.sellerId, status: existing.status },
      hasActiveTrade,
    )
  ) {
    return err("FORBIDDEN", "Cannot remove a listing with an active trade");
  }

  const okRemove = await deps.softRemove(listingId, existing.sellerId, actor.role === "admin");
  if (!okRemove) {
    return err("ALREADY_GRABBED", "Listing could not be removed");
  }

  return ok({ id: listingId });
}
