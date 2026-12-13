import { describe, expect, it, vi } from "vitest";
import type { AuthzUser } from "@/lib/authz";
import type { TradeViewRow } from "@/lib/db/trades";
import { toTradeView } from "@/lib/mappers/trade";
import {
  expireStaleTrades,
  grabListing,
  type TradeServiceDeps,
} from "@/lib/services/trade-service";

const buyer: AuthzUser = {
  id: "11111111-1111-4111-8111-111111111111",
  role: "student",
  isActive: true,
  mustChangePassword: false,
  phone: "+919876543210",
};

const seller: AuthzUser = {
  id: "22222222-2222-4222-8222-222222222222",
  role: "student",
  isActive: true,
  mustChangePassword: false,
  phone: "+919123456789",
};

const sampleTradeRow: TradeViewRow = {
  id: "33333333-3333-4333-8333-333333333333",
  listingId: "44444444-4444-4444-8444-444444444444",
  buyerId: buyer.id,
  sellerId: seller.id,
  status: "meetup_proposed",
  spotId: "55555555-5555-4555-8555-555555555555",
  meetAt: new Date("2026-12-14T06:30:00Z"),
  proposedBy: buyer.id,
  counterUsed: false,
  buyerReceivedAt: null,
  sellerPaidAt: null,
  cancelReason: null,
  expiresAt: new Date("2026-12-14T04:00:00Z"),
  createdAt: new Date("2026-12-13T04:00:00Z"),
  updatedAt: new Date("2026-12-13T04:00:00Z"),
  listing: {
    id: "44444444-4444-4444-8444-444444444444",
    title: "Data Structures Book",
    price: 200,
    status: "reserved",
    images: [],
  },
  spot: {
    id: "55555555-5555-4555-8555-555555555555",
    name: "College Canteen",
    imageUrl: "/spots/04_college_canteen_dining_hall_3_4.png",
  },
  buyer: {
    id: buyer.id,
    fullName: "BUYER STUDENT NAME",
    rollNo: 10,
    year: 3,
    phone: buyer.phone,
    branch: { code: "AIML" },
  },
  seller: {
    id: seller.id,
    fullName: "SELLER STUDENT NAME",
    rollNo: 20,
    year: 3,
    phone: seller.phone,
    branch: { code: "AIML" },
  },
};

function makeDeps(overrides: Partial<TradeServiceDeps> = {}): TradeServiceDeps {
  return {
    grabAtomic: vi.fn().mockResolvedValue({ kind: "ok", tradeId: "trade-1" }),
    findTradeById: vi.fn().mockResolvedValue(sampleTradeRow),
    leaveAtomic: vi.fn().mockResolvedValue(true),
    proposeAtomic: vi.fn().mockResolvedValue(true),
    respondAtomic: vi.fn().mockResolvedValue(true),
    isSpotActive: vi.fn().mockResolvedValue(true),
    checkGrabRateLimit: vi.fn().mockResolvedValue({ allowed: true, resetAtMs: Date.now() }),
    expireBatch: vi.fn().mockResolvedValue(2),
    confirmAtomic: vi.fn().mockResolvedValue({ ok: true, status: "meetup_confirmed" }),
    detectDisputesBatch: vi.fn().mockResolvedValue(0),
    findTradesByTab: vi.fn().mockResolvedValue([]),
    now: () => new Date(),
    ...overrides,
  };
}

describe("trade-service", () => {
  it("allows exactly 1 winner out of 20 concurrent Grabs", async () => {
    let grabbed = false;
    const deps = makeDeps({
      grabAtomic: vi.fn(async () => {
        if (!grabbed) {
          grabbed = true;
          return { kind: "ok" as const, tradeId: "winner-trade" };
        }
        return { kind: "already_grabbed" as const };
      }),
    });

    const attempts = Array.from({ length: 20 }, (_, index) =>
      grabListing(
        { ...buyer, id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}` },
        { listingId: sampleTradeRow.listingId },
        deps,
      ),
    );
    const results = await Promise.all(attempts);
    const winners = results.filter((r) => r.ok);
    const losers = results.filter((r) => !r.ok && r.error.code === "ALREADY_GRABBED");

    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(19);
  });

  it("rejects grab when buyer is at 3-grab cap", async () => {
    const deps = makeDeps({
      grabAtomic: vi.fn().mockResolvedValue({ kind: "grab_limit" }),
    });
    const res = await grabListing(buyer, { listingId: sampleTradeRow.listingId }, deps);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("GRAB_LIMIT");
    }
  });

  it("hides counterparty phone before meetup_confirmed and reveals it after", () => {
    const before = toTradeView(sampleTradeRow, buyer);
    expect(before.counterparty.phone).toBeUndefined();
    expect(JSON.stringify(before)).not.toContain(seller.phone ?? "");

    const confirmedRow: TradeViewRow = { ...sampleTradeRow, status: "meetup_confirmed" };
    const after = toTradeView(confirmedRow, buyer);
    expect(after.counterparty.phone).toBe(seller.phone);
  });

  it("expires stale trades in bounded batches", async () => {
    const deps = makeDeps();
    const count = await expireStaleTrades(new Date(), deps);
    expect(count).toBe(2);
    expect(deps.expireBatch).toHaveBeenCalledWith(expect.any(Date), 500);
  });
});
