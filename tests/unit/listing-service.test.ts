import { describe, expect, it, vi } from "vitest";
import type { AuthzUser } from "@/lib/authz";
import type { ListingCardRow, ListingDetailRow } from "@/lib/db/listings";
import {
  createListing,
  getDashboardListings,
  getListingDetail,
  removeListing,
  updateListing,
  type ListingServiceDeps,
} from "@/lib/services/listing-service";

const buyer: AuthzUser = {
  id: "u-buyer",
  role: "student",
  isActive: true,
  mustChangePassword: false,
  phone: "+919876543210",
};

const seller: AuthzUser = { ...buyer, id: "u-seller" };

const sampleCardRow: ListingCardRow = {
  id: "l-1",
  sellerId: seller.id,
  title: "Casio FX-991ES Plus",
  category: "electronics",
  condition: "like_new",
  price: 600,
  status: "available",
  createdAt: new Date("2026-12-13T00:00:00Z"),
  seller: {
    id: seller.id,
    fullName: "MALI AADITYA DILIP",
    year: 3,
    branch: { code: "AIML" },
  },
  images: [
    {
      id: "img-1",
      url: "https://res.cloudinary.com/demo/image/upload/v1/campx/listings/calc.webp",
      position: 0,
    },
  ],
};

const sampleDetailRow: ListingDetailRow = {
  ...sampleCardRow,
  description: "Working great",
  updatedAt: new Date("2026-12-13T00:00:00Z"),
  seller: {
    id: seller.id,
    fullName: "MALI AADITYA DILIP",
    year: 3,
    branch: { code: "AIML", name: "Artificial Intelligence and Machine Learning" },
  },
  images: [
    {
      id: "img-1",
      cloudinaryPublicId: "campx/listings/calc",
      url: "https://res.cloudinary.com/demo/image/upload/v1/campx/listings/calc.webp",
      position: 0,
    },
  ],
  trades: [],
};

function makeDeps(overrides: Partial<ListingServiceDeps> = {}): ListingServiceDeps {
  return {
    findFeed: vi.fn().mockResolvedValue({ rows: [sampleCardRow], nextCursor: null }),
    findById: vi.fn().mockResolvedValue(sampleDetailRow),
    insert: vi.fn().mockResolvedValue("l-new"),
    update: vi.fn().mockResolvedValue(true),
    softRemove: vi.fn().mockResolvedValue(true),
    ...overrides,
  };
}

describe("listing-service", () => {
  it("fetches feed in a single query and excludes private user fields", async () => {
    const deps = makeDeps();
    const res = await getDashboardListings(buyer, { limit: 20 }, deps);
    expect(res.ok).toBe(true);
    expect(deps.findFeed).toHaveBeenCalledTimes(1);
    if (res.ok) {
      const serialized = JSON.stringify(res.data.items);
      expect(serialized).not.toContain("phone");
      expect(serialized).not.toContain("prn");
      expect(serialized).not.toContain("passwordHash");
      expect(serialized).not.toContain("localGuardian");
      expect(res.data.items[0]?.sellerName).toBe("Mali Aaditya Dilip");
    }
  });

  it("hides reserved listing detail from non-participants", async () => {
    const reservedRow: ListingDetailRow = {
      ...sampleDetailRow,
      status: "reserved",
      trades: [{ id: "t-1", buyerId: "other-buyer", status: "grabbed" }],
    };
    const res = await getListingDetail(buyer, "l-1", makeDeps({ findById: vi.fn().mockResolvedValue(reservedRow) }));
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("FORBIDDEN");
    }
  });

  it("blocks edit/remove by non-owner or when active trade exists", async () => {
    const deps = makeDeps();
    const nonOwnerEdit = await updateListing(buyer, "l-1", { title: "Hacked Title" }, deps);
    expect(nonOwnerEdit.ok).toBe(false);

    const reservedRow: ListingDetailRow = {
      ...sampleDetailRow,
      status: "reserved",
      trades: [{ id: "t-1", buyerId: buyer.id, status: "grabbed" }],
    };
    const activeTradeRemove = await removeListing(
      seller,
      "l-1",
      makeDeps({ findById: vi.fn().mockResolvedValue(reservedRow) }),
    );
    expect(activeTradeRemove.ok).toBe(false);
  });

  it("creates listing when valid", async () => {
    const deps = makeDeps();
    const res = await createListing(
      seller,
      {
        title: "Lab Coat Size L",
        description: "Cotton",
        category: "lab_gear",
        condition: "good",
        price: 150,
        images: [
          {
            cloudinaryPublicId: "campx/listings/coat",
            url: "https://res.cloudinary.com/demo/image/upload/v1/campx/listings/coat.webp",
          },
        ],
      },
      deps,
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.id).toBe("l-new");
    }
  });
});
