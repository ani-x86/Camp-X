import { describe, expect, it, vi } from "vitest";
import type { AuthzUser } from "@/lib/authz";
import {
  addAdminSpot,
  getAdminReports,
  reportListing,
  resolveAdminDispute,
  setAdminSpotActive,
  type AdminServiceDeps,
} from "@/lib/services/admin-service";

const student: AuthzUser = {
  id: "11111111-1111-4111-8111-111111111111",
  role: "student",
  isActive: true,
  mustChangePassword: false,
  phone: "+919876543210",
};

const admin: AuthzUser = { ...student, id: "22222222-2222-4222-8222-222222222222", role: "admin" };
const listingId = "33333333-3333-4333-8333-333333333333";
const spotId = "44444444-4444-4444-8444-444444444444";
const tradeId = "55555555-5555-4555-8555-555555555555";

function makeDeps(overrides: Partial<AdminServiceDeps> = {}): AdminServiceDeps {
  return {
    findListing: vi.fn().mockResolvedValue({
      id: listingId,
      sellerId: "99999999-9999-4999-8999-999999999999",
      status: "available",
    }),
    insertReport: vi.fn().mockResolvedValue({ ok: true, id: "rep-1" }),
    checkReportRateLimit: vi.fn().mockResolvedValue({ allowed: true, resetAtMs: Date.now() }),
    findAllSpots: vi.fn().mockResolvedValue([]),
    createSpot: vi.fn().mockResolvedValue({ ok: true, id: spotId }),
    toggleSpot: vi.fn().mockResolvedValue({ ok: true }),
    findOpenReports: vi.fn().mockResolvedValue([]),
    takedownListing: vi.fn().mockResolvedValue(true),
    findDisputedTrades: vi.fn().mockResolvedValue([
      {
        id: tradeId,
        listingId,
        buyerId: student.id,
        sellerId: "99999999-9999-4999-8999-999999999999",
        status: "disputed",
        proposedBy: student.id,
        counterUsed: false,
        meetAt: new Date("2026-12-10T04:00:00Z"),
        buyerReceivedAt: new Date(),
        sellerPaidAt: null,
        listing: { title: "Book", price: 100 },
        buyer: { fullName: "Buyer" },
        seller: { fullName: "Seller" },
      },
    ]),
    resolveDispute: vi.fn().mockResolvedValue(true),
    findAuditLogs: vi.fn().mockResolvedValue([]),
    ...overrides,
  };
}

describe("admin-service", () => {
  it("blocks non-admins from admin actions", async () => {
    const deps = makeDeps();
    expect((await getAdminReports(student, deps)).ok).toBe(false);
    expect(
      (await addAdminSpot(student, { name: "Gate", imageUrl: "https://example.com/a.jpg" }, deps)).ok,
    ).toBe(false);
    expect(
      (
        await resolveAdminDispute(
          student,
          { tradeId, resolution: "complete", note: "Resolved" },
          deps,
        )
      ).ok,
    ).toBe(false);
  });

  it("blocks self-reporting and allows valid student reports", async () => {
    const selfDeps = makeDeps({
      findListing: vi.fn().mockResolvedValue({
        id: listingId,
        sellerId: student.id,
        status: "available",
      }),
    });
    const selfRes = await reportListing(
      student,
      { listingId, reason: "Testing self report" },
      selfDeps,
    );
    expect(selfRes.ok).toBe(false);

    const validRes = await reportListing(
      student,
      { listingId, reason: "Misleading item description" },
      makeDeps(),
    );
    expect(validRes.ok).toBe(true);
  });

  it("enforces minimum 1 active spot when disabling", async () => {
    const deps = makeDeps({
      toggleSpot: vi.fn().mockResolvedValue({
        ok: false,
        reason: "At least 1 active meeting spot is required",
      }),
    });
    const res = await setAdminSpotActive(admin, { spotId, isActive: false }, deps);
    expect(res.ok).toBe(false);
  });

  it("allows admin to resolve disputed trades", async () => {
    const deps = makeDeps();
    const res = await resolveAdminDispute(
      admin,
      { tradeId, resolution: "complete", note: "Both parties confirmed offline" },
      deps,
    );
    expect(res.ok).toBe(true);
    expect(deps.resolveDispute).toHaveBeenCalledTimes(1);
  });
});
