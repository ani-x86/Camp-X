import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type {
  CreateListingInput,
  ListingFeedQuery,
  UpdateListingInput,
} from "@/lib/validators/listing";

export const listingCardSelect = {
  id: true,
  sellerId: true,
  title: true,
  category: true,
  condition: true,
  price: true,
  status: true,
  createdAt: true,
  seller: {
    select: {
      id: true,
      fullName: true,
      year: true,
      branch: {
        select: { code: true },
      },
    },
  },
  images: {
    select: {
      id: true,
      url: true,
      position: true,
    },
    orderBy: { position: "asc" },
    take: 1,
  },
} satisfies Prisma.ListingSelect;

export const listingDetailSelect = {
  id: true,
  sellerId: true,
  title: true,
  description: true,
  category: true,
  condition: true,
  price: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  seller: {
    select: {
      id: true,
      fullName: true,
      year: true,
      branch: {
        select: { code: true, name: true },
      },
    },
  },
  images: {
    select: {
      id: true,
      cloudinaryPublicId: true,
      url: true,
      position: true,
    },
    orderBy: { position: "asc" },
  },
  trades: {
    where: {
      status: { in: ["grabbed", "meetup_proposed", "meetup_confirmed", "disputed"] },
    },
    select: {
      id: true,
      buyerId: true,
      status: true,
    },
    take: 1,
  },
} satisfies Prisma.ListingSelect;

export type ListingCardRow = Prisma.ListingGetPayload<{ select: typeof listingCardSelect }>;
export type ListingDetailRow = Prisma.ListingGetPayload<{ select: typeof listingDetailSelect }>;

interface DecodedCursor {
  createdAt: string;
  id: string;
}

export function encodeListingCursor(createdAt: Date, id: string): string {
  return Buffer.from(JSON.stringify({ createdAt: createdAt.toISOString(), id }), "utf8").toString(
    "base64url",
  );
}

export function decodeListingCursor(cursor: string): DecodedCursor | null {
  try {
    const parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as Partial<DecodedCursor>;
    if (typeof parsed.createdAt !== "string" || typeof parsed.id !== "string") {
      return null;
    }
    if (Number.isNaN(Date.parse(parsed.createdAt))) {
      return null;
    }
    return { createdAt: parsed.createdAt, id: parsed.id };
  } catch {
    return null;
  }
}

export async function findAvailableListingsCursor(
  query: ListingFeedQuery,
): Promise<{ rows: ListingCardRow[]; nextCursor: string | null }> {
  const decodedCursor = query.cursor ? decodeListingCursor(query.cursor) : null;
  const where: Prisma.ListingWhereInput = {
    status: "available",
  };

  if (query.category) {
    where.category = query.category;
  }
  if (query.q && query.q.length > 0) {
    where.title = { contains: query.q, mode: "insensitive" };
  }
  if (query.min !== undefined || query.max !== undefined) {
    where.price = {
      ...(query.min !== undefined ? { gte: query.min } : {}),
      ...(query.max !== undefined ? { lte: query.max } : {}),
    };
  }
  if (decodedCursor) {
    const cursorDate = new Date(decodedCursor.createdAt);
    where.OR = [
      { createdAt: { lt: cursorDate } },
      { createdAt: cursorDate, id: { lt: decodedCursor.id } },
    ];
  }

  const rows = await prisma.listing.findMany({
    where,
    select: listingCardSelect,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: query.limit + 1,
  });

  const hasMore = rows.length > query.limit;
  const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
  const lastRow = pageRows.at(-1);
  const nextCursor =
    hasMore && lastRow ? encodeListingCursor(lastRow.createdAt, lastRow.id) : null;

  return { rows: pageRows, nextCursor };
}

export async function findListingDetailById(id: string): Promise<ListingDetailRow | null> {
  return prisma.listing.findUnique({
    where: { id },
    select: listingDetailSelect,
  });
}

export async function insertListingWithImages(
  sellerId: string,
  input: CreateListingInput,
): Promise<string> {
  const created = await prisma.listing.create({
    data: {
      sellerId,
      title: input.title,
      description: input.description,
      category: input.category,
      condition: input.condition,
      price: input.price,
      images: {
        create: input.images.map((img, position) => ({
          cloudinaryPublicId: img.cloudinaryPublicId,
          url: img.url,
          position,
        })),
      },
    },
    select: { id: true },
  });
  return created.id;
}

export async function updateAvailableListing(
  listingId: string,
  sellerId: string,
  input: UpdateListingInput,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.listing.updateMany({
      where: { id: listingId, sellerId, status: "available" },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.condition !== undefined ? { condition: input.condition } : {}),
        ...(input.price !== undefined ? { price: input.price } : {}),
        version: { increment: 1 },
      },
    });
    if (updated.count === 0) {
      return false;
    }

    if (input.images) {
      await tx.listingImage.deleteMany({ where: { listingId } });
      await tx.listingImage.createMany({
        data: input.images.map((img, position) => ({
          listingId,
          cloudinaryPublicId: img.cloudinaryPublicId,
          url: img.url,
          position,
        })),
      });
    }
    return true;
  });
}

export async function softRemoveAvailableListing(
  listingId: string,
  sellerId: string,
  isAdmin: boolean,
): Promise<boolean> {
  const where: Prisma.ListingWhereInput = isAdmin
    ? { id: listingId, status: { not: "removed" } }
    : { id: listingId, sellerId, status: "available" };

  const updated = await prisma.listing.updateMany({
    where,
    data: { status: "removed", version: { increment: 1 } },
  });
  return updated.count > 0;
}

export async function findExpiredRemovedListingImages(
  cutoffDate: Date,
  limit = 100,
): Promise<Array<{ id: string; cloudinaryPublicId: string }>> {
  return prisma.listingImage.findMany({
    where: {
      listing: {
        status: "removed",
        updatedAt: { lt: cutoffDate },
      },
    },
    select: {
      id: true,
      cloudinaryPublicId: true,
    },
    take: limit,
  });
}

export async function deleteListingImageRows(ids: string[]): Promise<void> {
  if (ids.length === 0) {
    return;
  }
  await prisma.listingImage.deleteMany({
    where: { id: { in: ids } },
  });
}
