import { describe, expect, it } from "vitest";
import { canTransition, type TradeMachineState } from "@/lib/trade-machine";

const baseTrade: TradeMachineState = {
  status: "grabbed",
  counterUsed: false,
  proposedBy: null,
  buyerId: "buyer-1",
  sellerId: "seller-1",
};

describe("trade-machine", () => {
  it("handles grabbed transitions", () => {
    expect(canTransition(baseTrade, "propose", "buyer", "buyer-1")).toEqual({
      allowed: true,
      nextStatus: "meetup_proposed",
    });
    expect(canTransition(baseTrade, "leave", "buyer", "buyer-1")).toEqual({
      allowed: true,
      nextStatus: "cancelled",
    });
    expect(canTransition(baseTrade, "expire", "system")).toEqual({
      allowed: true,
      nextStatus: "expired",
    });
    expect(canTransition(baseTrade, "accept", "seller", "seller-1").allowed).toBe(false);
    expect(canTransition(baseTrade, "propose", "seller", "seller-1").allowed).toBe(false);
  });

  it("handles meetup_proposed transitions including single counter round", () => {
    const proposed: TradeMachineState = {
      ...baseTrade,
      status: "meetup_proposed",
      proposedBy: "buyer-1",
      counterUsed: false,
    };

    expect(canTransition(proposed, "accept", "seller", "seller-1")).toEqual({
      allowed: true,
      nextStatus: "meetup_confirmed",
    });
    expect(canTransition(proposed, "accept", "buyer", "buyer-1").allowed).toBe(false);
    expect(canTransition(proposed, "counter", "seller", "seller-1")).toEqual({
      allowed: true,
      nextStatus: "meetup_proposed",
    });

    const afterCounter: TradeMachineState = {
      ...proposed,
      proposedBy: "seller-1",
      counterUsed: true,
    };
    expect(canTransition(afterCounter, "counter", "seller", "seller-1").allowed).toBe(false);
    expect(canTransition(afterCounter, "accept", "buyer", "buyer-1")).toEqual({
      allowed: true,
      nextStatus: "meetup_confirmed",
    });
  });

  it("handles meetup_confirmed, disputed, and terminal states", () => {
    const confirmed: TradeMachineState = { ...baseTrade, status: "meetup_confirmed" };
    expect(canTransition(confirmed, "cancel", "buyer", "buyer-1").allowed).toBe(true);
    expect(canTransition(confirmed, "confirm_received", "buyer", "buyer-1").allowed).toBe(true);
    expect(canTransition(confirmed, "confirm_paid", "seller", "seller-1").allowed).toBe(true);
    expect(canTransition(confirmed, "dispute", "system").allowed).toBe(true);
    expect(canTransition(confirmed, "propose", "buyer", "buyer-1").allowed).toBe(false);

    const disputed: TradeMachineState = { ...baseTrade, status: "disputed" };
    expect(canTransition(disputed, "admin_resolve_complete", "admin")).toEqual({
      allowed: true,
      nextStatus: "completed",
    });
    expect(canTransition(disputed, "admin_resolve_cancel", "admin")).toEqual({
      allowed: true,
      nextStatus: "cancelled",
    });
    expect(canTransition(disputed, "admin_resolve_complete", "buyer").allowed).toBe(false);

    const completed: TradeMachineState = { ...baseTrade, status: "completed" };
    expect(canTransition(completed, "leave", "buyer").allowed).toBe(false);
    expect(canTransition({ ...baseTrade, status: "cancelled" }, "propose", "buyer").allowed).toBe(false);
    expect(canTransition({ ...baseTrade, status: "expired" }, "propose", "buyer").allowed).toBe(false);
  });
});
