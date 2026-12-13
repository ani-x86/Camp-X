import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ListingFeed } from "@/components/listing-feed";
import type { ListingCardDto } from "@/lib/mappers/listing";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const sampleItem: ListingCardDto = {
  id: "l-1",
  sellerId: "u-1",
  title: "Engineering Drawing Kit",
  category: "lab_gear",
  condition: "good",
  price: 300,
  status: "available",
  createdAt: "2026-12-13T00:00:00.000Z",
  thumbnailUrl: null,
  sellerName: "Mali Aaditya Dilip",
  sellerBranchCode: "AIML",
  sellerYear: 3,
};

describe("ListingFeed", () => {
  it("renders initial listing cards", () => {
    render(<ListingFeed initialItems={[sampleItem]} initialNextCursor={null} />);
    expect(screen.getByText("Engineering Drawing Kit")).toBeInTheDocument();
    expect(screen.getByText("₹300")).toBeInTheDocument();
  });

  it("renders empty state when no listings exist", () => {
    render(<ListingFeed initialItems={[]} initialNextCursor={null} />);
    expect(screen.getByText("No listings match your filters")).toBeInTheDocument();
  });
});
