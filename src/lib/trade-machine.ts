import type { TradeStatus } from "@prisma/client";

export type TradeActorRole = "buyer" | "seller" | "admin" | "system";

export type TradeAction =
  | "propose"
  | "counter"
  | "accept"
  | "leave"
  | "cancel"
  | "expire"
  | "confirm_received"
  | "confirm_paid"
  | "dispute"
  | "admin_resolve_complete"
  | "admin_resolve_cancel";

export interface TradeMachineState {
  status: TradeStatus;
  counterUsed: boolean;
  proposedBy: string | null;
  buyerId: string;
  sellerId: string;
}

export interface TransitionResult {
  allowed: boolean;
  nextStatus?: TradeStatus;
  reason?: string;
}

export function canTransition(
  trade: TradeMachineState,
  action: TradeAction,
  actorRole: TradeActorRole,
  actorId?: string,
): TransitionResult {
  switch (trade.status) {
    case "grabbed": {
      if (action === "propose" && actorRole === "buyer") {
        return { allowed: true, nextStatus: "meetup_proposed" };
      }
      if (action === "leave" && actorRole === "buyer") {
        return { allowed: true, nextStatus: "cancelled" };
      }
      if (action === "expire" && actorRole === "system") {
        return { allowed: true, nextStatus: "expired" };
      }
      return { allowed: false, reason: `Cannot ${action} when trade is grabbed` };
    }

    case "meetup_proposed": {
      if (action === "accept") {
        const isCounterparty =
          (actorRole === "buyer" || actorRole === "seller") &&
          actorId !== undefined &&
          trade.proposedBy !== actorId;
        if (isCounterparty) {
          return { allowed: true, nextStatus: "meetup_confirmed" };
        }
        return { allowed: false, reason: "Only the counterparty can accept the proposal" };
      }
      if (action === "counter") {
        if (actorRole === "seller" && !trade.counterUsed && trade.proposedBy !== trade.sellerId) {
          return { allowed: true, nextStatus: "meetup_proposed" };
        }
        return { allowed: false, reason: "Counter-proposal is not available" };
      }
      if (action === "leave" && actorRole === "buyer") {
        return { allowed: true, nextStatus: "cancelled" };
      }
      if (action === "expire" && actorRole === "system") {
        return { allowed: true, nextStatus: "expired" };
      }
      return { allowed: false, reason: `Cannot ${action} when meetup is proposed` };
    }

    case "meetup_confirmed": {
      if (action === "cancel" && (actorRole === "buyer" || actorRole === "seller")) {
        return { allowed: true, nextStatus: "cancelled" };
      }
      if (action === "confirm_received" && actorRole === "buyer") {
        return { allowed: true, nextStatus: "meetup_confirmed" };
      }
      if (action === "confirm_paid" && actorRole === "seller") {
        return { allowed: true, nextStatus: "meetup_confirmed" };
      }
      if (action === "dispute" && actorRole === "system") {
        return { allowed: true, nextStatus: "disputed" };
      }
      return { allowed: false, reason: `Cannot ${action} when meetup is confirmed` };
    }

    case "disputed": {
      if (action === "admin_resolve_complete" && actorRole === "admin") {
        return { allowed: true, nextStatus: "completed" };
      }
      if (action === "admin_resolve_cancel" && actorRole === "admin") {
        return { allowed: true, nextStatus: "cancelled" };
      }
      return { allowed: false, reason: `Cannot ${action} when trade is disputed` };
    }

    case "completed":
    case "cancelled":
    case "expired":
      return { allowed: false, reason: `Trade is already ${trade.status}` };

    default: {
      const exhaustive: never = trade.status;
      return { allowed: false, reason: `Unhandled trade status: ${String(exhaustive)}` };
    }
  }
}
