import {
  canManageSpots,
  canReportListing,
  canResolveDispute,
  isOnboardedUser,
  type AuthzUser,
} from "@/lib/authz";
import {
  createSpotAdmin,
  findAllSpotsAdmin,
  findAuditLogsAdmin,
  findDisputedTradesAdmin,
  findOpenReportsAdmin,
  insertListingReport,
  resolveDisputeAdmin,
  takedownListingAdmin,
  toggleSpotAdmin,
  type AdminSpotRow,
  type AuditLogRow,
  type DisputedTradeRow,
  type OpenReportRow,
} from "@/lib/db/admin";
import { findListingDetailById } from "@/lib/db/listings";
import { checkReportRateLimit } from "@/lib/ratelimit";
import { canTransition } from "@/lib/trade-machine";
import { err, ok, type ActionResult } from "@/lib/types/result";
import {
  createSpotSchema,
  reportListingSchema,
  resolveDisputeSchema,
  takedownListingSchema,
  toggleSpotSchema,
} from "@/lib/validators/admin";

export interface AdminServiceDeps {
  findListing: (id: string) => Promise<{ id: string; sellerId: string; status: "available" | "reserved" | "sold" | "removed" } | null>;
  insertReport: typeof insertListingReport;
  checkReportRateLimit: typeof checkReportRateLimit;
  findAllSpots: typeof findAllSpotsAdmin;
  createSpot: typeof createSpotAdmin;
  toggleSpot: typeof toggleSpotAdmin;
  findOpenReports: typeof findOpenReportsAdmin;
  takedownListing: typeof takedownListingAdmin;
  findDisputedTrades: typeof findDisputedTradesAdmin;
  resolveDispute: typeof resolveDisputeAdmin;
  findAuditLogs: typeof findAuditLogsAdmin;
}

const defaultDeps: AdminServiceDeps = {
  findListing: findListingDetailById,
  insertReport: insertListingReport,
  checkReportRateLimit,
  findAllSpots: findAllSpotsAdmin,
  createSpot: createSpotAdmin,
  toggleSpot: toggleSpotAdmin,
  findOpenReports: findOpenReportsAdmin,
  takedownListing: takedownListingAdmin,
  findDisputedTrades: findDisputedTradesAdmin,
  resolveDispute: resolveDisputeAdmin,
  findAuditLogs: findAuditLogsAdmin,
};

export async function reportListing(
  actor: AuthzUser,
  rawInput: unknown,
  deps: AdminServiceDeps = defaultDeps,
): Promise<ActionResult<{ id: string }>> {
  if (!isOnboardedUser(actor)) {
    return err("FORBIDDEN", "Complete onboarding first");
  }

  const parsed = reportListingSchema.safeParse(rawInput);
  if (!parsed.success) {
    return err("VALIDATION", parsed.error.issues[0]?.message ?? "Invalid report");
  }

  const rate = await deps.checkReportRateLimit(actor.id);
  if (!rate.allowed) {
    return err("RATE_LIMITED", "Too many reports submitted. Try again later.");
  }

  const listing = await deps.findListing(parsed.data.listingId);
  if (!listing) {
    return err("NOT_FOUND", "Listing not found");
  }

  if (!canReportListing(actor, listing)) {
    return err("FORBIDDEN", "You cannot report your own listing");
  }

  const result = await deps.insertReport(listing.id, actor.id, parsed.data.reason);
  if (!result.ok) {
    return result.code === "DUPLICATE"
      ? err("VALIDATION", "You have already reported this listing")
      : err("NOT_FOUND", "Listing not found");
  }

  return ok({ id: result.id });
}

export async function getAdminSpots(
  actor: AuthzUser,
  deps: AdminServiceDeps = defaultDeps,
): Promise<ActionResult<AdminSpotRow[]>> {
  if (!canManageSpots(actor)) {
    return err("FORBIDDEN", "Admin access required");
  }
  return ok(await deps.findAllSpots());
}

export async function addAdminSpot(
  actor: AuthzUser,
  rawInput: unknown,
  deps: AdminServiceDeps = defaultDeps,
): Promise<ActionResult<{ id: string }>> {
  if (!canManageSpots(actor)) {
    return err("FORBIDDEN", "Admin access required");
  }

  const parsed = createSpotSchema.safeParse(rawInput);
  if (!parsed.success) {
    return err("VALIDATION", parsed.error.issues[0]?.message ?? "Invalid spot data");
  }

  const res = await deps.createSpot(actor.id, parsed.data.name, parsed.data.imageUrl);
  if (!res.ok) {
    return err("VALIDATION", res.reason);
  }
  return ok({ id: res.id });
}

export async function setAdminSpotActive(
  actor: AuthzUser,
  rawInput: unknown,
  deps: AdminServiceDeps = defaultDeps,
): Promise<ActionResult<{ updated: true }>> {
  if (!canManageSpots(actor)) {
    return err("FORBIDDEN", "Admin access required");
  }

  const parsed = toggleSpotSchema.safeParse(rawInput);
  if (!parsed.success) {
    return err("VALIDATION", "Invalid spot toggle request");
  }

  const res = await deps.toggleSpot(actor.id, parsed.data.spotId, parsed.data.isActive);
  if (!res.ok) {
    return err("VALIDATION", res.reason);
  }
  return ok({ updated: true });
}

export async function getAdminReports(
  actor: AuthzUser,
  deps: AdminServiceDeps = defaultDeps,
): Promise<ActionResult<OpenReportRow[]>> {
  if (!isOnboardedUser(actor) || actor.role !== "admin") {
    return err("FORBIDDEN", "Admin access required");
  }
  return ok(await deps.findOpenReports(50));
}

export async function takedownReportedListing(
  actor: AuthzUser,
  rawInput: unknown,
  deps: AdminServiceDeps = defaultDeps,
): Promise<ActionResult<{ removed: true }>> {
  if (!isOnboardedUser(actor) || actor.role !== "admin") {
    return err("FORBIDDEN", "Admin access required");
  }

  const parsed = takedownListingSchema.safeParse(rawInput);
  if (!parsed.success) {
    return err("VALIDATION", parsed.error.issues[0]?.message ?? "Invalid takedown reason");
  }

  const removed = await deps.takedownListing(actor.id, parsed.data.listingId, parsed.data.reason);
  if (!removed) {
    return err("NOT_FOUND", "Listing not found");
  }
  return ok({ removed: true });
}

export async function getAdminDisputes(
  actor: AuthzUser,
  deps: AdminServiceDeps = defaultDeps,
): Promise<ActionResult<DisputedTradeRow[]>> {
  if (!canResolveDispute(actor)) {
    return err("FORBIDDEN", "Admin access required");
  }
  return ok(await deps.findDisputedTrades(50));
}

export async function resolveAdminDispute(
  actor: AuthzUser,
  rawInput: unknown,
  deps: AdminServiceDeps = defaultDeps,
): Promise<ActionResult<{ resolved: true }>> {
  if (!canResolveDispute(actor)) {
    return err("FORBIDDEN", "Admin access required");
  }

  const parsed = resolveDisputeSchema.safeParse(rawInput);
  if (!parsed.success) {
    return err("VALIDATION", parsed.error.issues[0]?.message ?? "Invalid dispute resolution");
  }

  const disputes = await deps.findDisputedTrades(50);
  const trade = disputes.find((d) => d.id === parsed.data.tradeId);
  if (!trade) {
    return err("NOT_FOUND", "Disputed trade not found");
  }

  const action =
    parsed.data.resolution === "complete" ? "admin_resolve_complete" : "admin_resolve_cancel";
  const transition = canTransition(trade, action, "admin", actor.id);
  if (!transition.allowed) {
    return err("INVALID_TRANSITION", transition.reason ?? "Cannot resolve trade");
  }

  const resolved = await deps.resolveDispute(
    actor.id,
    parsed.data.tradeId,
    parsed.data.resolution,
    parsed.data.note,
  );
  if (!resolved) {
    return err("INVALID_TRANSITION", "Trade is no longer disputed");
  }
  return ok({ resolved: true });
}

export async function getAdminAuditLogs(
  actor: AuthzUser,
  deps: AdminServiceDeps = defaultDeps,
): Promise<ActionResult<AuditLogRow[]>> {
  if (!isOnboardedUser(actor) || actor.role !== "admin") {
    return err("FORBIDDEN", "Admin access required");
  }
  return ok(await deps.findAuditLogs(50));
}
