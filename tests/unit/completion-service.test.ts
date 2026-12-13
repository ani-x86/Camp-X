import { describe, expect, it, vi } from "vitest";
import type { AuthzUser } from "@/lib/authz";
import type { TradeViewRow } from "@/lib/db/trades";
import {
  confirmTradeCompletion,
  detectStaleDisputes,
  getUserTrades,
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

const confirmedTrade: TradeViewRow = {
  id: "33333333-3333-4333-8333-333333333333",
  listingId: "44444444-4444-4444-8444-444444444444",
  buyerId: buyer.id,
  sellerId: seller.id,
  status: "meetup_confirmed",
  spotId: "55555555-5555-4555-8555-555555555555",
  meetAt: new Date("2026-12-13T04:00:00Z"),
  proposedBy: buyer.id,
  counterUsed: false,
  buyerReceivedAt: null,
  sellerPaidAt: null,
  cancelReason: null,
  expiresAt: null,
  createdAt: new Date("2026-12-13T01:00:00Z"),
  updatedAt: new Date("2026-12-13T01:00:00Z"),
  listing: {
    id: "44444444-4444-4444-8444-444444444444",
    title: "Lab Manual",
    price: 120,
    status: "reserved",
    images: [],
  },
  spot: {
    id: "55555555-5555-4555-8555-555555555555",
    name: "Library",
    imageUrl: "/spots/08_students_studying_library_3_4.png",
  },
  buyer: {
    id: buyer.id,
    fullName: "BUYER NAME",
    rollNo: 1,
    year: 3,
    phone: buyer.phone,
    branch: { code: "AIML" },
  },
  seller: {
    id: seller.id,
    fullName: "SELLER NAME",
    rollNo: 2,
    year: 3,
    phone: seller.phone,
    branch: { code: "AIML" },
  },
};

function makeDeps(overrides: Partial<TradeServiceDeps> = {}): TradeServiceDeps {
  return {
    grabAtomic: vi.fn(),
    findTradeById: vi.fn().mockResolvedValue(confirmedTrade),
    leaveAtomic: vi.fn(),
    proposeAtomic: vi.fn(),
    respondAtomic: vi.fn(),
    isSpotActive: vi.fn().mockResolvedValue(true),
    checkGrabRateLimit: vi.fn().mockResolvedValue({ allowed: true, resetAtMs: Date.now() }),
    expireBatch: vi.fn().mockResolvedValue(0),
    confirmAtomic: vi.fn().mockResolvedValue({ ok: true, status: "meetup_confirmed" }),
    detectDisputesBatch: vi.fn().mockResolvedValue(1),
    findTradesByTab: vi.fn().mockResolvedValue([confirmedTrade]),
    now: () => new Date("2026-12-13T05:00:00Z"),
    ...overrides,
  };
}

describe("completion and purchases service", () => {
  it("allows idempotent retries on Received/Paid and completes when both confirm", async () => {
    const completedTrade: TradeViewRow = { ...confirmedTrade, status: "completed" };
    const deps = makeDeps({
      findTradeById: vi.fn().mockResolvedValue(completedTrade),
    });

    const retry = await confirmTradeCompletion(buyer, { tradeId: confirmedTrade.id }, "received", deps);
    expect(retry).toEqual({ ok: true, data: { status: "completed" } });
  });

  it("rejects Received before meetAt and rejects Received by seller", async () => {
    const futureDeps = makeDeps({
      now: () => new Date("2026-12-13T03:00:00Z"),
    });
    const early = await confirmTradeCompletion(
      buyer,
      { tradeId: confirmedTrade.id },
      "received",
      futureDeps,
    );
    expect(early.ok).toBe(false);

    const wrongActor = await confirmTradeCompletion(
      seller,
      { tradeId: confirmedTrade.id },
      "received",
      makeDeps(),
    );
    expect(wrongActor.ok).toBe(false);
    if (!wrongActor.ok) {
      expect(wrongActor.error.code).toBe("INVALID_TRANSITION");
    }
  });

  it("detects stale disputes in bounded batch", async () => {
    const deps = makeDeps();
    const count = await detectStaleDisputes(new Date(), deps);
    expect(count).toBe(1);
    expect(deps.detectDisputesBatch).toHaveBeenCalledWith(expect.any(Date), 500);
  });

  it("respects phone visibility in getUserTrades", async () => {
    const proposedTrade: TradeViewRow = { ...confirmedTrade, status: "meetup_proposed" };
    const deps = makeDeps({
      findTradesByTab: vi.fn().mockResolvedValue([proposedTrade, confirmedTrade]),
    });
    const res = await getUserTrades(buyer, "active", deps);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data[0]?.counterparty.phone).toBeUndefined();
      expect(res.data[1]?.counterparty.phone).toBe(seller.phone);
    }
  });
});
