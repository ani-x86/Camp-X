import type { TradeStatus } from "@prisma/client";
import { isOnboardedUser, type AuthzUser } from "@/lib/authz";
import { isSpotActive } from "@/lib/db/spots";
import {
  confirmCompletionAtomic,
  detectDisputesBatch,
  expireStaleTradesBatch,
  findTradesByUserTab,
  findTradeViewById,
  grabListingAtomic,
  leaveTradeAtomic,
  proposeMeetupAtomic,
  respondMeetupAtomic,
  type GrabDbOutcome,
  type TradeViewRow,
} from "@/lib/db/trades";
import { toTradeView, type TradeViewDto } from "@/lib/mappers/trade";
import { checkGrabRateLimit } from "@/lib/ratelimit";
import { canTransition } from "@/lib/trade-machine";
import { err, ok, type ActionResult } from "@/lib/types/result";
import {
  confirmTradeSchema,
  grabSchema,
  leaveSchema,
  proposeMeetupSchema,
  respondMeetupSchema,
  tradesTabSchema,
} from "@/lib/validators/trade";

export interface TradeServiceDeps {
  grabAtomic: (listingId: string, buyerId: string) => Promise<GrabDbOutcome>;
  findTradeById: (tradeId: string) => Promise<TradeViewRow | null>;
  leaveAtomic: (
    tradeId: string,
    listingId: string,
    sellerId: string,
    reason?: string,
  ) => Promise<boolean>;
  proposeAtomic: (
    tradeId: string,
    listingId: string,
    buyerId: string,
    sellerId: string,
    spotId: string,
    meetAt: Date,
  ) => Promise<boolean>;
  respondAtomic: (params: {
    tradeId: string;
    listingId: string;
    actorId: string;
    notifyUserId: string;
    decision: "accept" | "counter";
    spotId?: string;
    meetAt?: Date;
  }) => Promise<boolean>;
  isSpotActive: (spotId: string) => Promise<boolean>;
  checkGrabRateLimit: (userId: string) => Promise<{ allowed: boolean; resetAtMs: number }>;
  expireBatch: (now: Date, limit?: number) => Promise<number>;
  confirmAtomic: (
    tradeId: string,
    actorId: string,
    kind: "received" | "paid",
    now?: Date,
  ) => Promise<{ ok: true; status: TradeStatus } | { ok: false; reason: string }>;
  detectDisputesBatch: (now?: Date, limit?: number) => Promise<number>;
  findTradesByTab: (
    userId: string,
    tab: "active" | "history" | "sales",
    limit?: number,
  ) => Promise<TradeViewRow[]>;
  now: () => Date;
}

const defaultDeps: TradeServiceDeps = {
  grabAtomic: grabListingAtomic,
  findTradeById: findTradeViewById,
  leaveAtomic: leaveTradeAtomic,
  proposeAtomic: proposeMeetupAtomic,
  respondAtomic: respondMeetupAtomic,
  isSpotActive,
  checkGrabRateLimit,
  expireBatch: expireStaleTradesBatch,
  confirmAtomic: confirmCompletionAtomic,
  detectDisputesBatch,
  findTradesByTab: findTradesByUserTab,
  now: () => new Date(),
};

export async function grabListing(
  actor: AuthzUser,
  rawInput: unknown,
  deps: TradeServiceDeps = defaultDeps,
): Promise<ActionResult<{ tradeId: string }>> {
  if (!isOnboardedUser(actor)) {
    return err("FORBIDDEN", "Complete onboarding before grabbing items");
  }

  const parsed = grabSchema.safeParse(rawInput);
  if (!parsed.success) {
    return err("VALIDATION", "Invalid listing ID");
  }

  const rate = await deps.checkGrabRateLimit(actor.id);
  if (!rate.allowed) {
    return err("RATE_LIMITED", "Too many grab attempts. Try again shortly.");
  }

  const outcome = await deps.grabAtomic(parsed.data.listingId, actor.id);
  switch (outcome.kind) {
    case "ok":
      return ok({ tradeId: outcome.tradeId });
    case "not_found":
      return err("NOT_FOUND", "Listing not found");
    case "own_listing":
      return err("OWN_LISTING", "You cannot grab your own listing");
    case "already_grabbed":
      return err("ALREADY_GRABBED", "Already grabbed by another student");
    case "grab_limit":
      return err("GRAB_LIMIT", "You can hold at most 3 active grabs at a time");
  }
}

export async function leaveTrade(
  actor: AuthzUser,
  rawInput: unknown,
  deps: TradeServiceDeps = defaultDeps,
): Promise<ActionResult<{ tradeId: string }>> {
  if (!isOnboardedUser(actor)) {
    return err("FORBIDDEN", "Complete onboarding first");
  }

  const parsed = leaveSchema.safeParse(rawInput);
  if (!parsed.success) {
    return err("VALIDATION", "Invalid leave request");
  }

  const trade = await deps.findTradeById(parsed.data.tradeId);
  if (!trade) {
    return err("NOT_FOUND", "Trade not found");
  }

  const actorRole =
    trade.buyerId === actor.id ? "buyer" : trade.sellerId === actor.id ? "seller" : null;
  if (!actorRole) {
    return err("FORBIDDEN", "You are not part of this trade");
  }

  const action = trade.status === "meetup_confirmed" ? "cancel" : "leave";
  const transition = canTransition(trade, action, actorRole, actor.id);
  if (!transition.allowed) {
    return err("INVALID_TRANSITION", transition.reason ?? "Cannot leave this trade");
  }

  if (action === "cancel" && (!parsed.data.reason || parsed.data.reason.trim().length < 3)) {
    return err("VALIDATION", "Please provide a short reason for cancelling a confirmed meetup");
  }

  const notifyId = actorRole === "buyer" ? trade.sellerId : trade.buyerId;
  const updated = await deps.leaveAtomic(
    trade.id,
    trade.listingId,
    notifyId,
    parsed.data.reason,
  );
  if (!updated) {
    return err("INVALID_TRANSITION", "Trade state changed; refresh and try again");
  }

  return ok({ tradeId: trade.id });
}

export async function proposeMeetup(
  actor: AuthzUser,
  rawInput: unknown,
  deps: TradeServiceDeps = defaultDeps,
): Promise<ActionResult<{ tradeId: string }>> {
  if (!isOnboardedUser(actor)) {
    return err("FORBIDDEN", "Complete onboarding first");
  }

  const parsed = proposeMeetupSchema.safeParse(rawInput);
  if (!parsed.success) {
    return err("VALIDATION", parsed.error.issues[0]?.message ?? "Invalid meetup proposal");
  }

  const trade = await deps.findTradeById(parsed.data.tradeId);
  if (!trade) {
    return err("NOT_FOUND", "Trade not found");
  }

  const actorRole = trade.buyerId === actor.id ? "buyer" : "seller";
  if (trade.buyerId !== actor.id) {
    return err("FORBIDDEN", "Only the buyer can propose the initial meetup");
  }

  const transition = canTransition(trade, "propose", actorRole, actor.id);
  if (!transition.allowed) {
    return err("INVALID_TRANSITION", transition.reason ?? "Cannot propose meetup right now");
  }

  const activeSpot = await deps.isSpotActive(parsed.data.spotId);
  if (!activeSpot) {
    return err("VALIDATION", "Selected meeting spot is no longer active");
  }

  const saved = await deps.proposeAtomic(
    trade.id,
    trade.listingId,
    trade.buyerId,
    trade.sellerId,
    parsed.data.spotId,
    parsed.data.meetAt,
  );
  if (!saved) {
    return err("INVALID_TRANSITION", "Trade state changed; refresh and try again");
  }

  return ok({ tradeId: trade.id });
}

export async function respondMeetup(
  actor: AuthzUser,
  rawInput: unknown,
  deps: TradeServiceDeps = defaultDeps,
): Promise<ActionResult<{ tradeId: string }>> {
  if (!isOnboardedUser(actor)) {
    return err("FORBIDDEN", "Complete onboarding first");
  }

  const parsed = respondMeetupSchema.safeParse(rawInput);
  if (!parsed.success) {
    return err("VALIDATION", parsed.error.issues[0]?.message ?? "Invalid meetup response");
  }

  const trade = await deps.findTradeById(parsed.data.tradeId);
  if (!trade) {
    return err("NOT_FOUND", "Trade not found");
  }

  const actorRole =
    trade.buyerId === actor.id ? "buyer" : trade.sellerId === actor.id ? "seller" : null;
  if (!actorRole) {
    return err("FORBIDDEN", "You are not part of this trade");
  }

  const transition = canTransition(trade, parsed.data.decision, actorRole, actor.id);
  if (!transition.allowed) {
    return err("INVALID_TRANSITION", transition.reason ?? "Action not allowed");
  }

  if (parsed.data.decision === "counter" && parsed.data.spotId) {
    const activeSpot = await deps.isSpotActive(parsed.data.spotId);
    if (!activeSpot) {
      return err("VALIDATION", "Selected meeting spot is no longer active");
    }
  }

  const notifyUserId = actor.id === trade.buyerId ? trade.sellerId : trade.buyerId;
  const saved = await deps.respondAtomic({
    tradeId: trade.id,
    listingId: trade.listingId,
    actorId: actor.id,
    notifyUserId,
    decision: parsed.data.decision,
    ...(parsed.data.spotId ? { spotId: parsed.data.spotId } : {}),
    ...(parsed.data.meetAt ? { meetAt: parsed.data.meetAt } : {}),
  });

  if (!saved) {
    return err("INVALID_TRANSITION", "Trade state changed; refresh and try again");
  }

  return ok({ tradeId: trade.id });
}

export async function expireStaleTrades(
  now: Date = new Date(),
  deps: TradeServiceDeps = defaultDeps,
): Promise<number> {
  return deps.expireBatch(now, 500);
}

export async function confirmTradeCompletion(
  actor: AuthzUser,
  rawInput: unknown,
  kind: "received" | "paid",
  deps: TradeServiceDeps = defaultDeps,
): Promise<ActionResult<{ status: TradeStatus }>> {
  if (!isOnboardedUser(actor)) {
    return err("FORBIDDEN", "Complete onboarding first");
  }

  const parsed = confirmTradeSchema.safeParse(rawInput);
  if (!parsed.success) {
    return err("VALIDATION", "Invalid trade ID");
  }

  const trade = await deps.findTradeById(parsed.data.tradeId);
  if (!trade) {
    return err("NOT_FOUND", "Trade not found");
  }

  if (trade.status === "completed") {
    if (trade.buyerId !== actor.id && trade.sellerId !== actor.id) {
      return err("FORBIDDEN", "You are not part of this trade");
    }
    return ok({ status: "completed" });
  }

  const actorRole =
    trade.buyerId === actor.id ? "buyer" : trade.sellerId === actor.id ? "seller" : null;
  if (!actorRole) {
    return err("FORBIDDEN", "You are not part of this trade");
  }

  const action = kind === "received" ? "confirm_received" : "confirm_paid";
  const transition = canTransition(trade, action, actorRole, actor.id);
  if (!transition.allowed) {
    return err("INVALID_TRANSITION", transition.reason ?? "Cannot confirm completion yet");
  }

  const currentTime = deps.now();
  if (trade.meetAt && trade.meetAt.getTime() > currentTime.getTime()) {
    return err("INVALID_TRANSITION", "You can confirm after the scheduled meetup time");
  }

  const outcome = await deps.confirmAtomic(trade.id, actor.id, kind, currentTime);
  if (!outcome.ok) {
    return err("INVALID_TRANSITION", outcome.reason);
  }

  return ok({ status: outcome.status });
}

export async function detectStaleDisputes(
  now: Date = new Date(),
  deps: TradeServiceDeps = defaultDeps,
): Promise<number> {
  return deps.detectDisputesBatch(now, 500);
}

export async function getUserTrades(
  viewer: AuthzUser,
  rawTab: unknown,
  deps: TradeServiceDeps = defaultDeps,
): Promise<ActionResult<TradeViewDto[]>> {
  if (!isOnboardedUser(viewer)) {
    return err("FORBIDDEN", "Complete onboarding first");
  }

  const parsedTab = tradesTabSchema.safeParse(rawTab ?? "active");
  if (!parsedTab.success) {
    return err("VALIDATION", "Invalid trades tab");
  }

  const rows = await deps.findTradesByTab(viewer.id, parsedTab.data, 20);
  return ok(rows.map((row) => toTradeView(row, viewer)));
}
