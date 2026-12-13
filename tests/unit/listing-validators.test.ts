import { describe, expect, it } from "vitest";
import { createListingSchema, listingFeedQuerySchema } from "@/lib/validators/listing";

const validImage = {
  cloudinaryPublicId: "campx/listings/abc123",
  url: "https://res.cloudinary.com/demo/image/upload/v1/campx/listings/abc123.webp",
};

describe("listing validators", () => {
  it("accepts a valid createListing payload and strips control characters", () => {
    const res = createListingSchema.safeParse({
      title: "  DBMS Textbook\u0007 ",
      description: "Clean copy",
      category: "books",
      condition: "like_new",
      price: 250,
      images: [validImage],
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.title).toBe("DBMS Textbook");
    }
  });

  it("rejects public_id outside campx/listings/ prefix", () => {
    const res = createListingSchema.safeParse({
      title: "Calculator",
      category: "electronics",
      condition: "good",
      price: 500,
      images: [{ cloudinaryPublicId: "other/folder/x", url: validImage.url }],
    });
    expect(res.success).toBe(false);
  });

  it("caps feed limit at 50", () => {
    expect(listingFeedQuerySchema.safeParse({ limit: 20 }).success).toBe(true);
    expect(listingFeedQuerySchema.safeParse({ limit: 51 }).success).toBe(false);
  });
});
