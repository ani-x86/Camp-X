import type { ItemCategory, ItemCondition, ListingStatus } from "@prisma/client";
import { toCloudinaryThumbUrl } from "@/lib/cloudinary";
import { formatStudentName } from "@/lib/constants";
import type { ListingCardRow, ListingDetailRow } from "@/lib/db/listings";

export interface ListingCardDto {
  id: string;
  sellerId: string;
  title: string;
  category: ItemCategory;
  condition: ItemCondition;
  price: number;
  status: ListingStatus;
  createdAt: string;
  thumbnailUrl: string | null;
  sellerName: string;
  sellerBranchCode: string;
  sellerYear: number;
}

export interface ListingDetailDto {
  id: string;
  sellerId: string;
  title: string;
  description: string;
  category: ItemCategory;
  condition: ItemCondition;
  price: number;
  status: ListingStatus;
  createdAt: string;
  updatedAt: string;
  images: Array<{
    id: string;
    cloudinaryPublicId: string;
    url: string;
    thumbUrl: string;
    position: number;
  }>;
  sellerName: string;
  sellerBranchCode: string;
  sellerBranchName: string;
  sellerYear: number;
  activeTradeId: string | null;
  activeBuyerId: string | null;
}

export function toListingCardDto(row: ListingCardRow): ListingCardDto {
  const firstImage = row.images[0];
  return {
    id: row.id,
    sellerId: row.sellerId,
    title: row.title,
    category: row.category,
    condition: row.condition,
    price: row.price,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    thumbnailUrl: firstImage ? toCloudinaryThumbUrl(firstImage.url, 480) : null,
    sellerName: formatStudentName(row.seller.fullName),
    sellerBranchCode: row.seller.branch.code,
    sellerYear: row.seller.year,
  };
}

export function toListingDetailDto(row: ListingDetailRow): ListingDetailDto {
  const activeTrade = row.trades[0];
  return {
    id: row.id,
    sellerId: row.sellerId,
    title: row.title,
    description: row.description,
    category: row.category,
    condition: row.condition,
    price: row.price,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    images: row.images.map((img) => ({
      id: img.id,
      cloudinaryPublicId: img.cloudinaryPublicId,
      url: img.url,
      thumbUrl: toCloudinaryThumbUrl(img.url, 960),
      position: img.position,
    })),
    sellerName: formatStudentName(row.seller.fullName),
    sellerBranchCode: row.seller.branch.code,
    sellerBranchName: row.seller.branch.name,
    sellerYear: row.seller.year,
    activeTradeId: activeTrade?.id ?? null,
    activeBuyerId: activeTrade?.buyerId ?? null,
  };
}
