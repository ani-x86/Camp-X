import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PurchasesTabs } from "@/components/purchases-tabs";
import type { TradeViewDto } from "@/lib/mappers/trade";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("@/app/(app)/listings/[id]/trade-actions", () => ({
  confirmReceivedAction: vi.fn(),
  confirmPaidAction: vi.fn(),
}));

const activeTrade: TradeViewDto = {
  id: "t-1",
  listingId: "l-1",
  listingTitle: "Microcontroller Kit",
  listingPrice: 450,
  listingThumbUrl: null,
  buyerId: "buyer-1",
  sellerId: "seller-1",
  status: "meetup_confirmed",
  spot: { id: "s-1", name: "Canteen", imageUrl: "/spots/04_college_canteen_dining_hall_3_4.png" },
  meetAt: "2026-12-12T04:00:00Z",
  proposedBy: "buyer-1",
  counterUsed: false,
  buyerReceivedAt: null,
  sellerPaidAt: null,
  cancelReason: null,
  expiresAt: null,
  createdAt: "2026-12-13T00:00:00Z",
  counterparty: {
    id: "seller-1",
    fullName: "Seller Student",
    rollNo: 5,
    branchCode: "AIML",
    year: 3,
    phone: "+919123456789",
  },
};

const historyTrade: TradeViewDto = {
  ...activeTrade,
  id: "t-2",
  listingTitle: "Old Notes",
  status: "completed",
};

describe("PurchasesTabs", () => {
  it("renders Active, History, and Sales tabs and switches cleanly", () => {
    render(
      <PurchasesTabs
        activeTrades={[activeTrade]}
        historyTrades={[historyTrade]}
        salesTrades={[]}
        viewerId="buyer-1"
      />,
    );

    expect(screen.getByText("Microcontroller Kit")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Received" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /History/i }));
    expect(screen.getByText("Old Notes")).toBeInTheDocument();
  });
});
