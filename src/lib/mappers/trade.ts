import type { TradeStatus } from "@prisma/client";
import { canSeePhone, type AuthzUser } from "@/lib/authz";
import { toCloudinaryThumbUrl } from "@/lib/cloudinary";
import { formatStudentName } from "@/lib/constants";
import type { TradeViewRow } from "@/lib/db/trades";

export interface TradeCounterpartyDto {
  id: string;
  fullName: string;
  rollNo: number;
  branchCode: string;
  year: number;
  phone?: string | null;
}

export interface TradeViewDto {
  id: string;
  listingId: string;
  listingTitle: string;
  listingPrice: number;
  listingThumbUrl: string | null;
  buyerId: string;
  sellerId: string;
  status: TradeStatus;
  spot: {
    id: string;
    name: string;
    imageUrl: string;
  } | null;
  meetAt: string | null;
  proposedBy: string | null;
  counterUsed: boolean;
  buyerReceivedAt: string | null;
  sellerPaidAt: string | null;
  cancelReason: string | null;
  expiresAt: string | null;
  createdAt: string;
  counterparty: TradeCounterpartyDto;
}

export function toTradeView(row: TradeViewRow, viewer: AuthzUser): TradeViewDto {
  const showPhone = canSeePhone(viewer, {
    id: row.id,
    buyerId: row.buyerId,
    sellerId: row.sellerId,
    status: row.status,
    proposedBy: row.proposedBy,
    counterUsed: row.counterUsed,
  });

  const isBuyer = viewer.id === row.buyerId;
  const counterpartySource = isBuyer ? row.seller : row.buyer;
  const firstImage = row.listing.images[0];

  const counterparty: TradeCounterpartyDto = {
    id: counterpartySource.id,
    fullName: formatStudentName(counterpartySource.fullName),
    rollNo: counterpartySource.rollNo,
    branchCode: counterpartySource.branch.code,
    year: counterpartySource.year,
    ...(showPhone ? { phone: counterpartySource.phone } : {}),
  };

  return {
    id: row.id,
    listingId: row.listingId,
    listingTitle: row.listing.title,
    listingPrice: row.listing.price,
    listingThumbUrl: firstImage ? toCloudinaryThumbUrl(firstImage.url, 320) : null,
    buyerId: row.buyerId,
    sellerId: row.sellerId,
    status: row.status,
    spot: row.spot,
    meetAt: row.meetAt ? row.meetAt.toISOString() : null,
    proposedBy: row.proposedBy,
    counterUsed: row.counterUsed,
    buyerReceivedAt: row.buyerReceivedAt ? row.buyerReceivedAt.toISOString() : null,
    sellerPaidAt: row.sellerPaidAt ? row.sellerPaidAt.toISOString() : null,
    cancelReason: row.cancelReason,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    counterparty,
  };
}
