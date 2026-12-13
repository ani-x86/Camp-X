import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GrabButton } from "@/components/grab-button";
import type { TradeViewDto } from "@/lib/mappers/trade";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("@/app/(app)/listings/[id]/trade-actions", () => ({
  grabListingAction: vi.fn(),
  leaveTradeAction: vi.fn(),
}));

const activeBuyerTrade: TradeViewDto = {
  id: "t-1",
  listingId: "l-1",
  listingTitle: "Book",
  listingPrice: 100,
  listingThumbUrl: null,
  buyerId: "buyer-1",
  sellerId: "seller-1",
  status: "grabbed",
  spot: null,
  meetAt: null,
  proposedBy: null,
  counterUsed: false,
  buyerReceivedAt: null,
  sellerPaidAt: null,
  cancelReason: null,
  expiresAt: null,
  createdAt: "2026-12-13T00:00:00Z",
  counterparty: {
    id: "seller-1",
    fullName: "Seller",
    rollNo: 1,
    branchCode: "AIML",
    year: 3,
  },
};

describe("GrabButton", () => {
  it("renders Grab when listing is available to another student", () => {
    render(
      <GrabButton
        listingId="l-1"
        isSeller={false}
        listingStatus="available"
        activeTrade={null}
        viewerId="buyer-1"
      />,
    );
    expect(screen.getByRole("button", { name: "Grab" })).toBeInTheDocument();
  });

  it("renders Leave when viewer is the active buyer", () => {
    render(
      <GrabButton
        listingId="l-1"
        isSeller={false}
        listingStatus="reserved"
        activeTrade={activeBuyerTrade}
        viewerId="buyer-1"
      />,
    );
    expect(screen.getByRole("button", { name: "Leave" })).toBeInTheDocument();
  });

  it("renders nothing for the seller", () => {
    const { container } = render(
      <GrabButton
        listingId="l-1"
        isSeller={true}
        listingStatus="available"
        activeTrade={null}
        viewerId="seller-1"
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
