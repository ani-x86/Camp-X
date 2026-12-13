import type { ItemCategory } from "@prisma/client";
import { listingCardSelect, type ListingCardRow } from "@/lib/db/listings";
import { prisma } from "@/lib/db/prisma";

export interface PriceStatDto {
  category: ItemCategory;
  median: number;
  p25: number;
  p75: number;
  sample: number;
}

export async function refreshPriceStats(): Promise<number> {
  const rows = await prisma.$queryRaw<
    Array<{
      category: ItemCategory;
      median: number;
      p25: number;
      p75: number;
      sample: bigint;
    }>
  >`
    SELECT
      l.category,
      ROUND(PERCENTILE_CONT(0.50) WITHIN GROUP (ORDER BY l.price))::int AS median,
      ROUND(PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY l.price))::int AS p25,
      ROUND(PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY l.price))::int AS p75,
      COUNT(*) AS sample
    FROM trades t
    JOIN listings l ON l.id = t.listing_id
    WHERE t.status = 'completed'
    GROUP BY l.category
  `;

  for (const row of rows) {
    await prisma.priceStat.upsert({
      where: { category: row.category },
      update: {
        median: row.median,
        p25: row.p25,
        p75: row.p75,
        sample: Number(row.sample),
      },
      create: {
        category: row.category,
        median: row.median,
        p25: row.p25,
        p75: row.p75,
        sample: Number(row.sample),
      },
    });
  }

  return rows.length;
}

export async function findPriceStatByCategory(
  category: ItemCategory,
): Promise<PriceStatDto | null> {
  const stat = await prisma.priceStat.findUnique({
    where: { category },
    select: { category: true, median: true, p25: true, p75: true, sample: true },
  });
  if (!stat || stat.sample < 3) {
    return null;
  }
  return stat;
}

export async function findSimilarAvailableListings(
  listingId: string,
  category: ItemCategory,
  limit = 4,
): Promise<ListingCardRow[]> {
  return prisma.listing.findMany({
    where: {
      id: { not: listingId },
      category,
      status: "available",
    },
    select: listingCardSelect,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
  });
}
