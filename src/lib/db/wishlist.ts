import { prisma } from "@/lib/db/prisma";

export async function isListingWishlisted(
  userId: string,
  listingId: string,
): Promise<boolean> {
  const row = await prisma.wishlistItem.findUnique({
    where: { userId_listingId: { userId, listingId } },
    select: { id: true },
  });
  return row !== null;
}

export async function toggleWishlistItem(
  userId: string,
  listingId: string,
): Promise<{ saved: boolean }> {
  const existing = await prisma.wishlistItem.findUnique({
    where: { userId_listingId: { userId, listingId } },
    select: { id: true },
  });

  if (existing) {
    await prisma.wishlistItem.delete({ where: { id: existing.id } });
    return { saved: false };
  }

  await prisma.wishlistItem.create({
    data: { userId, listingId },
  });
  return { saved: true };
}
