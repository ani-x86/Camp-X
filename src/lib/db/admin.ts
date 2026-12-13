import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export interface AdminSpotRow {
  id: string;
  name: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface OpenReportRow {
  id: string;
  listingId: string;
  reason: string;
  status: string;
  createdAt: Date;
  listing: {
    id: string;
    title: string;
    status: string;
    sellerId: string;
  };
  reporter: {
    id: string;
    fullName: string;
  };
}

export interface DisputedTradeRow {
  id: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  status: "disputed";
  proposedBy: string | null;
  counterUsed: boolean;
  meetAt: Date | null;
  buyerReceivedAt: Date | null;
  sellerPaidAt: Date | null;
  listing: { title: string; price: number };
  buyer: { fullName: string };
  seller: { fullName: string };
}

export interface AuditLogRow {
  id: string;
  actorId: string | null;
  action: string;
  target: string | null;
  meta: Record<string, unknown>;
  createdAt: Date;
  actorName: string | null;
}

export async function writeAuditLog(
  actorId: string,
  action: string,
  target: string,
  meta: Record<string, unknown> = {},
): Promise<void> {
  await prisma.auditLog.create({
    data: {
      actorId,
      action,
      target,
      meta: meta as Prisma.InputJsonValue,
    },
  });
}

export async function insertListingReport(
  listingId: string,
  reporterId: string,
  reason: string,
): Promise<{ ok: true; id: string } | { ok: false; code: "DUPLICATE" | "NOT_FOUND" }> {
  try {
    const created = await prisma.report.create({
      data: { listingId, reporterId, reason },
      select: { id: true },
    });
    return { ok: true, id: created.id };
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return { ok: false, code: "DUPLICATE" };
      }
      if (error.code === "P2003") {
        return { ok: false, code: "NOT_FOUND" };
      }
    }
    throw error;
  }
}

export async function findAllSpotsAdmin(): Promise<AdminSpotRow[]> {
  return prisma.meetingSpot.findMany({
    select: { id: true, name: true, imageUrl: true, sortOrder: true, isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
}

export async function createSpotAdmin(
  adminId: string,
  name: string,
  imageUrl: string,
): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
  try {
    const id = await prisma.$transaction(async (tx) => {
      const count = await tx.meetingSpot.count();
      const spot = await tx.meetingSpot.create({
        data: { name, imageUrl, sortOrder: count, isActive: true },
        select: { id: true },
      });
      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "admin.spot_create",
          target: `spot:${spot.id}`,
          meta: { name },
        },
      });
      return spot.id;
    });
    return { ok: true, id };
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, reason: "A meeting spot with this name already exists" };
    }
    throw error;
  }
}

export async function toggleSpotAdmin(
  adminId: string,
  spotId: string,
  isActive: boolean,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  return prisma.$transaction(async (tx) => {
    if (!isActive) {
      const activeOthers = await tx.meetingSpot.count({
        where: { isActive: true, id: { not: spotId } },
      });
      if (activeOthers < 1) {
        return { ok: false as const, reason: "At least 1 active meeting spot is required" };
      }
    }

    const updated = await tx.meetingSpot.updateMany({
      where: { id: spotId },
      data: { isActive },
    });
    if (updated.count === 0) {
      return { ok: false as const, reason: "Meeting spot not found" };
    }

    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: isActive ? "admin.spot_enable" : "admin.spot_disable",
        target: `spot:${spotId}`,
        meta: { isActive },
      },
    });
    return { ok: true as const };
  });
}

export async function findOpenReportsAdmin(limit = 50): Promise<OpenReportRow[]> {
  return prisma.report.findMany({
    where: { status: "open" },
    select: {
      id: true,
      listingId: true,
      reason: true,
      status: true,
      createdAt: true,
      listing: { select: { id: true, title: true, status: true, sellerId: true } },
      reporter: { select: { id: true, fullName: true } },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export async function takedownListingAdmin(
  adminId: string,
  listingId: string,
  reason: string,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const listing = await tx.listing.findUnique({
      where: { id: listingId },
      select: { id: true, sellerId: true, title: true },
    });
    if (!listing) {
      return false;
    }

    await tx.listing.update({
      where: { id: listingId },
      data: { status: "removed", version: { increment: 1 } },
    });

    await tx.report.updateMany({
      where: { listingId, status: "open" },
      data: { status: "resolved" },
    });

    await tx.notification.create({
      data: {
        userId: listing.sellerId,
        type: "listing.takedown",
        payload: { listingId, title: listing.title, reason },
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: "admin.listing_takedown",
        target: `listing:${listingId}`,
        meta: { reason },
      },
    });
    return true;
  });
}

export async function findDisputedTradesAdmin(limit = 50): Promise<DisputedTradeRow[]> {
  const rows = await prisma.trade.findMany({
    where: { status: "disputed" },
    select: {
      id: true,
      listingId: true,
      buyerId: true,
      sellerId: true,
      status: true,
      proposedBy: true,
      counterUsed: true,
      meetAt: true,
      buyerReceivedAt: true,
      sellerPaidAt: true,
      listing: { select: { title: true, price: true } },
      buyer: { select: { fullName: true } },
      seller: { select: { fullName: true } },
    },
    orderBy: { updatedAt: "asc" },
    take: limit,
  });
  return rows as DisputedTradeRow[];
}

export async function resolveDisputeAdmin(
  adminId: string,
  tradeId: string,
  resolution: "complete" | "cancel",
  note: string,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const trade = await tx.trade.findUnique({
      where: { id: tradeId },
      select: { id: true, listingId: true, buyerId: true, sellerId: true, status: true },
    });
    if (!trade || trade.status !== "disputed") {
      return false;
    }

    const nextTradeStatus = resolution === "complete" ? "completed" : "cancelled";
    const nextListingStatus = resolution === "complete" ? "sold" : "available";
    const now = new Date();

    await tx.trade.update({
      where: { id: trade.id },
      data: {
        status: nextTradeStatus,
        cancelReason: resolution === "cancel" ? note : null,
      },
    });

    await tx.listing.update({
      where: { id: trade.listingId },
      data: {
        status: nextListingStatus,
        ...(resolution === "complete" ? { soldAt: now } : {}),
        version: { increment: 1 },
      },
    });

    await tx.notification.createMany({
      data: [
        {
          userId: trade.buyerId,
          type: `trade.dispute_${resolution}d`,
          payload: { tradeId: trade.id, listingId: trade.listingId, note },
        },
        {
          userId: trade.sellerId,
          type: `trade.dispute_${resolution}d`,
          payload: { tradeId: trade.id, listingId: trade.listingId, note },
        },
      ],
    });

    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: `admin.dispute_${resolution}`,
        target: `trade:${trade.id}`,
        meta: { note },
      },
    });
    return true;
  });
}

export async function findAuditLogsAdmin(limit = 50): Promise<AuditLogRow[]> {
  const rows = await prisma.auditLog.findMany({
    select: {
      id: true,
      actorId: true,
      action: true,
      target: true,
      meta: true,
      createdAt: true,
      actor: { select: { fullName: true } },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return rows.map((row) => ({
    id: row.id.toString(),
    actorId: row.actorId,
    action: row.action,
    target: row.target,
    meta:
      typeof row.meta === "object" && row.meta !== null && !Array.isArray(row.meta)
        ? (row.meta as Record<string, unknown>)
        : {},
    createdAt: row.createdAt,
    actorName: row.actor?.fullName ?? null,
  }));
}
