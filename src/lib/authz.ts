import type { ListingStatus, TradeStatus, UserRole } from "@prisma/client";

export interface AuthzUser {
  id: string;
  role: UserRole;
  isActive: boolean;
  mustChangePassword: boolean;
  phone: string | null;
}

export interface AuthzListing {
  id: string;
  sellerId: string;
  status: ListingStatus;
}

export interface AuthzTrade {
  id: string;
  buyerId: string;
  sellerId: string;
  status: TradeStatus;
  proposedBy: string | null;
  counterUsed: boolean;
}

const PHONE_VISIBLE_STATUSES = new Set<TradeStatus>([
  "meetup_confirmed",
  "completed",
  "disputed",
]);

export function isOnboardedUser(user: AuthzUser | null): user is AuthzUser {
  return (
    user !== null &&
    user.isActive &&
    !user.mustChangePassword &&
    user.phone !== null
  );
}

export function canChangeOwnCredentials(user: AuthzUser | null): boolean {
  return user !== null && user.isActive;
}

export function canViewListing(
  user: AuthzUser | null,
  listing: AuthzListing,
  activeBuyerId: string | null = null,
): boolean {
  if (!isOnboardedUser(user)) {
    return false;
  }
  if (listing.status === "available") {
    return true;
  }
  if (user.role === "admin") {
    return true;
  }
  if (listing.sellerId === user.id) {
    return true;
  }
  return activeBuyerId !== null && activeBuyerId === user.id;
}

export function canCreateListing(user: AuthzUser | null): boolean {
  return isOnboardedUser(user);
}

export function canEditOrRemoveListing(
  user: AuthzUser | null,
  listing: AuthzListing,
  hasActiveTrade: boolean,
): boolean {
  if (!isOnboardedUser(user)) {
    return false;
  }
  if (user.role === "admin") {
    return true;
  }
  return listing.sellerId === user.id && !hasActiveTrade && listing.status === "available";
}

export function canGrab(user: AuthzUser | null, listing: AuthzListing): boolean {
  if (!isOnboardedUser(user)) {
    return false;
  }
  return listing.status === "available" && listing.sellerId !== user.id;
}

export function canLeave(user: AuthzUser | null, trade: AuthzTrade): boolean {
  if (!isOnboardedUser(user)) {
    return false;
  }
  if (trade.buyerId !== user.id) {
    return false;
  }
  return (
    trade.status === "grabbed" ||
    trade.status === "meetup_proposed" ||
    trade.status === "meetup_confirmed"
  );
}

export function canProposeMeetup(user: AuthzUser | null, trade: AuthzTrade): boolean {
  if (!isOnboardedUser(user)) {
    return false;
  }
  return trade.buyerId === user.id && trade.status === "grabbed";
}

export function canCounterMeetup(user: AuthzUser | null, trade: AuthzTrade): boolean {
  if (!isOnboardedUser(user)) {
    return false;
  }
  return (
    trade.sellerId === user.id &&
    trade.status === "meetup_proposed" &&
    !trade.counterUsed &&
    trade.proposedBy !== user.id
  );
}

export function canAcceptMeetup(user: AuthzUser | null, trade: AuthzTrade): boolean {
  if (!isOnboardedUser(user)) {
    return false;
  }
  return (
    trade.status === "meetup_proposed" &&
    (trade.buyerId === user.id || trade.sellerId === user.id) &&
    trade.proposedBy !== user.id
  );
}

export function canSeePhone(user: AuthzUser | null, trade: AuthzTrade): boolean {
  if (!isOnboardedUser(user)) {
    return false;
  }
  if (user.role === "admin") {
    return true;
  }
  const isParticipant = trade.buyerId === user.id || trade.sellerId === user.id;
  return isParticipant && PHONE_VISIBLE_STATUSES.has(trade.status);
}

export function canConfirmReceived(user: AuthzUser | null, trade: AuthzTrade): boolean {
  if (!isOnboardedUser(user)) {
    return false;
  }
  return trade.buyerId === user.id && trade.status === "meetup_confirmed";
}

export function canConfirmPaid(user: AuthzUser | null, trade: AuthzTrade): boolean {
  if (!isOnboardedUser(user)) {
    return false;
  }
  return trade.sellerId === user.id && trade.status === "meetup_confirmed";
}

export function canReportListing(user: AuthzUser | null, listing: AuthzListing): boolean {
  if (!isOnboardedUser(user)) {
    return false;
  }
  return listing.sellerId !== user.id;
}

export function canManageSpots(user: AuthzUser | null): boolean {
  return isOnboardedUser(user) && user.role === "admin";
}

export function canResolveDispute(user: AuthzUser | null): boolean {
  return isOnboardedUser(user) && user.role === "admin";
}
