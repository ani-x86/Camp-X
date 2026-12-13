import { Prisma, type TradeStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export const MAX_ACTIVE_GRABS = 3;
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const ACTIVE_TRADE_STATUSES: TradeStatus[] = [
  "grabbed",
  "meetup_proposed",
  "meetup_confirmed",
  "disputed",
];

export const tradeViewSelect = {
  id: true,
  listingId: true,
  buyerId: true,
  sellerId: true,
  status: true,
  spotId: true,
  meetAt: true,
  proposedBy: true,
  counterUsed: true,
  buyerReceivedAt: true,
  sellerPaidAt: true,
  cancelReason: true,
  expiresAt: true,
  createdAt: true,
  updatedAt: true,
  listing: {
    select: {
      id: true,
      title: true,
      price: true,
      status: true,
      images: {
        select: { url: true },
        orderBy: { position: "asc" },
        take: 1,
      },
    },
  },
  spot: {
    select: {
      id: true,
      name: true,
      imageUrl: true,
    },
  },
  buyer: {
    select: {
      id: true,
      fullName: true,
      rollNo: true,
      year: true,
      phone: true,
      branch: { select: { code: true } },
    },
  },
  seller: {
    select: {
      id: true,
      fullName: true,
      rollNo: true,
      year: true,
      phone: true,
      branch: { select: { code: true } },
    },
  },
} satisfies Prisma.TradeSelect;

export type TradeViewRow = Prisma.TradeGetPayload<{ select: typeof tradeViewSelect }>;

export type GrabDbOutcome =
  | { kind: "ok"; tradeId: string }
  | { kind: "not_found" }
  | { kind: "own_listing" }
  | { kind: "already_grabbed" }
  | { kind: "grab_limit" };

export async function findTradeViewById(tradeId: string): Promise<TradeViewRow | null> {
  return prisma.trade.findUnique({
    where: { id: tradeId },
    select: tradeViewSelect,
  });
}

export async function findActiveTradeForListing(listingId: string): Promise<TradeViewRow | null> {
  return prisma.trade.findFirst({
    where: {
      listingId,
      status: { in: ACTIVE_TRADE_STATUSES },
    },
    select: tradeViewSelect,
  });
}

export async function grabListingAtomic(
  listingId: string,
  buyerId: string,
): Promise<GrabDbOutcome> {
  try {
    return await prisma.$transaction(async (tx) => {
      const updated = await tx.listing.updateMany({
        where: {
          id: listingId,
          status: "available",
          sellerId: { not: buyerId },
        },
        data: {
          status: "reserved",
          version: { increment: 1 },
        },
      });

      if (updated.count === 0) {
        const listing = await tx.listing.findUnique({
          where: { id: listingId },
          select: { id: true, sellerId: true },
        });
        if (!listing) {
          return { kind: "not_found" as const };
        }
        if (listing.sellerId === buyerId) {
          return { kind: "own_listing" as const };
        }
        return { kind: "already_grabbed" as const };
      }

      const activeGrabCount = await tx.trade.count({
        where: {
          buyerId,
          status: { in: ACTIVE_TRADE_STATUSES },
        },
      });

      if (activeGrabCount >= MAX_ACTIVE_GRABS) {
        throw new Error("GRAB_LIMIT_EXCEEDED");
      }

      const listing = await tx.listing.findUniqueOrThrow({
        where: { id: listingId },
        select: { sellerId: true, title: true },
      });

      const expiresAt = new Date(Date.now() + TWENTY_FOUR_HOURS_MS);
      const trade = await tx.trade.create({
        data: {
          listingId,
          buyerId,
          sellerId: listing.sellerId,
          status: "grabbed",
          expiresAt,
        },
        select: { id: true },
      });

      await tx.notification.create({
        data: {
          userId: listing.sellerId,
          type: "trade.grabbed",
          payload: { tradeId: trade.id, listingId, title: listing.title },
        },
      });

      return { kind: "ok" as const, tradeId: trade.id };
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "GRAB_LIMIT_EXCEEDED") {
      return { kind: "grab_limit" };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { kind: "already_grabbed" };
    }
    throw error;
  }
}

export async function leaveTradeAtomic(
  tradeId: string,
  listingId: string,
  sellerId: string,
  reason?: string,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const updatedTrade = await tx.trade.updateMany({
      where: {
        id: tradeId,
        status: { in: ["grabbed", "meetup_proposed", "meetup_confirmed"] },
      },
      data: {
        status: "cancelled",
        cancelReason: reason ?? null,
        expiresAt: null,
      },
    });

    if (updatedTrade.count === 0) {
      return false;
    }

    await tx.listing.updateMany({
      where: { id: listingId, status: "reserved" },
      data: { status: "available", version: { increment: 1 } },
    });

    await tx.notification.create({
      data: {
        userId: sellerId,
        type: "trade.cancelled",
        payload: { tradeId, listingId },
      },
    });

    return true;
  });
}

export async function proposeMeetupAtomic(
  tradeId: string,
  listingId: string,
  buyerId: string,
  sellerId: string,
  spotId: string,
  meetAt: Date,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.trade.updateMany({
      where: { id: tradeId, buyerId, status: "grabbed" },
      data: {
        status: "meetup_proposed",
        spotId,
        meetAt,
        proposedBy: buyerId,
        expiresAt: new Date(Date.now() + TWENTY_FOUR_HOURS_MS),
      },
    });
    if (updated.count === 0) {
      return false;
    }

    await tx.notification.create({
      data: {
        userId: sellerId,
        type: "trade.meetup_proposed",
        payload: { tradeId, listingId },
      },
    });
    return true;
  });
}

export async function respondMeetupAtomic(params: {
  tradeId: string;
  listingId: string;
  actorId: string;
  notifyUserId: string;
  decision: "accept" | "counter";
  spotId?: string;
  meetAt?: Date;
}): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    if (params.decision === "accept") {
      const updated = await tx.trade.updateMany({
        where: {
          id: params.tradeId,
          status: "meetup_proposed",
          proposedBy: { not: params.actorId },
        },
        data: {
          status: "meetup_confirmed",
          expiresAt: null,
        },
      });
      if (updated.count === 0) {
        return false;
      }

      await tx.notification.create({
        data: {
          userId: params.notifyUserId,
          type: "trade.meetup_confirmed",
          payload: { tradeId: params.tradeId, listingId: params.listingId },
        },
      });
      return true;
    }

    const updated = await tx.trade.updateMany({
      where: {
        id: params.tradeId,
        sellerId: params.actorId,
        status: "meetup_proposed",
        counterUsed: false,
        proposedBy: { not: params.actorId },
      },
      data: {
        status: "meetup_proposed",
        spotId: params.spotId ?? null,
        meetAt: params.meetAt ?? null,
        proposedBy: params.actorId,
        counterUsed: true,
        expiresAt: new Date(Date.now() + TWENTY_FOUR_HOURS_MS),
      },
    });

    if (updated.count === 0) {
      return false;
    }

    await tx.notification.create({
      data: {
        userId: params.notifyUserId,
        type: "trade.meetup_countered",
        payload: { tradeId: params.tradeId, listingId: params.listingId },
      },
    });
    return true;
  });
}

export async function expireStaleTradesBatch(now: Date, limit = 500): Promise<number> {
  const staleTrades = await prisma.trade.findMany({
    where: {
      status: { in: ["grabbed", "meetup_proposed"] },
      expiresAt: { lt: now },
    },
    select: {
      id: true,
      listingId: true,
      buyerId: true,
      sellerId: true,
    },
    take: limit,
  });

  if (staleTrades.length === 0) {
    return 0;
  }

  let expiredCount = 0;
  await prisma.$transaction(async (tx) => {
    for (const trade of staleTrades) {
      const updated = await tx.trade.updateMany({
        where: {
          id: trade.id,
          status: { in: ["grabbed", "meetup_proposed"] },
        },
        data: {
          status: "expired",
          expiresAt: null,
        },
      });

      if (updated.count === 0) {
        continue;
      }

      await tx.listing.updateMany({
        where: { id: trade.listingId, status: "reserved" },
        data: { status: "available", version: { increment: 1 } },
      });

      await tx.notification.createMany({
        data: [
          {
            userId: trade.buyerId,
            type: "trade.expired",
            payload: { tradeId: trade.id, listingId: trade.listingId },
          },
          {
            userId: trade.sellerId,
            type: "trade.expired",
            payload: { tradeId: trade.id, listingId: trade.listingId },
          },
        ],
      });

      expiredCount += 1;
    }
  });

  return expiredCount;
}

export async function confirmCompletionAtomic(
  tradeId: string,
  actorId: string,
  kind: "received" | "paid",
  now: Date = new Date(),
): Promise<{ ok: true; status: TradeStatus } | { ok: false; reason: string }> {
  return prisma.$transaction(async (tx) => {
    const trade = await tx.trade.findUnique({
      where: { id: tradeId },
      select: {
        id: true,
        listingId: true,
        buyerId: true,
        sellerId: true,
        status: true,
        buyerReceivedAt: true,
        sellerPaidAt: true,
      },
    });

    if (!trade) {
      return { ok: false as const, reason: "Trade not found" };
    }

    if (trade.status === "completed") {
      return { ok: true as const, status: "completed" as const };
    }
    if (trade.status !== "meetup_confirmed") {
      return { ok: false as const, reason: "Trade must be meetup_confirmed" };
    }
    if (kind === "received" && trade.buyerId !== actorId) {
      return { ok: false as const, reason: "Only buyer can confirm Received" };
    }
    if (kind === "paid" && trade.sellerId !== actorId) {
      return { ok: false as const, reason: "Only seller can confirm Paid" };
    }

    if (kind === "received" && trade.buyerReceivedAt !== null) {
      return { ok: true as const, status: trade.status };
    }
    if (kind === "paid" && trade.sellerPaidAt !== null) {
      return { ok: true as const, status: trade.status };
    }

    const bothConfirmed =
      kind === "received" ? trade.sellerPaidAt !== null : trade.buyerReceivedAt !== null;
    const nextStatus: TradeStatus = bothConfirmed ? "completed" : "meetup_confirmed";

    await tx.trade.update({
      where: { id: trade.id },
      data: {
        ...(kind === "received" ? { buyerReceivedAt: now } : { sellerPaidAt: now }),
        status: nextStatus,
      },
    });

    if (bothConfirmed) {
      await tx.listing.updateMany({
        where: { id: trade.listingId, status: "reserved" },
        data: { status: "sold", soldAt: now, version: { increment: 1 } },
      });

      await tx.notification.createMany({
        data: [
          {
            userId: trade.buyerId,
            type: "trade.completed",
            payload: { tradeId: trade.id, listingId: trade.listingId },
          },
          {
            userId: trade.sellerId,
            type: "trade.completed",
            payload: { tradeId: trade.id, listingId: trade.listingId },
          },
        ],
      });
    }

    return { ok: true as const, status: nextStatus };
  });
}

const SEVENTY_TWO_HOURS_MS = 72 * 60 * 60 * 1000;

export async function detectDisputesBatch(now: Date = new Date(), limit = 500): Promise<number> {
  const cutoff = new Date(now.getTime() - SEVENTY_TWO_HOURS_MS);
  const candidates = await prisma.trade.findMany({
    where: {
      status: "meetup_confirmed",
      meetAt: { lt: cutoff },
      OR: [
        { buyerReceivedAt: { not: null }, sellerPaidAt: null },
        { buyerReceivedAt: null, sellerPaidAt: { not: null } },
      ],
    },
    select: {
      id: true,
      listingId: true,
      buyerId: true,
      sellerId: true,
    },
    take: limit,
  });

  if (candidates.length === 0) {
    return 0;
  }

  const admins = await prisma.user.findMany({
    where: { role: "admin", isActive: true },
    select: { id: true },
  });

  let disputedCount = 0;
  await prisma.$transaction(async (tx) => {
    for (const trade of candidates) {
      const updated = await tx.trade.updateMany({
        where: { id: trade.id, status: "meetup_confirmed" },
        data: { status: "disputed" },
      });
      if (updated.count === 0) {
        continue;
      }

      const recipientIds = Array.from(
        new Set([trade.buyerId, trade.sellerId, ...admins.map((a) => a.id)]),
      );
      await tx.notification.createMany({
        data: recipientIds.map((userId) => ({
          userId,
          type: "trade.disputed",
          payload: { tradeId: trade.id, listingId: trade.listingId },
        })),
      });
      disputedCount += 1;
    }
  });

  return disputedCount;
}

export async function findTradesByUserTab(
  userId: string,
  tab: "active" | "history" | "sales",
  limit = 20,
): Promise<TradeViewRow[]> {
  const where: Prisma.TradeWhereInput =
    tab === "active"
      ? {
          buyerId: userId,
          status: { in: ["grabbed", "meetup_proposed", "meetup_confirmed", "disputed"] },
        }
      : tab === "history"
        ? {
            buyerId: userId,
            status: { in: ["completed", "cancelled", "expired"] },
          }
        : {
            sellerId: userId,
          };

  return prisma.trade.findMany({
    where,
    select: tradeViewSelect,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}
