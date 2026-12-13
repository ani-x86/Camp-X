import { describe, expect, it } from "vitest";
import {
  canAcceptMeetup,
  canChangeOwnCredentials,
  canConfirmPaid,
  canConfirmReceived,
  canCounterMeetup,
  canCreateListing,
  canEditOrRemoveListing,
  canGrab,
  canLeave,
  canManageSpots,
  canProposeMeetup,
  canReportListing,
  canResolveDispute,
  canSeePhone,
  canViewListing,
  type AuthzListing,
  type AuthzTrade,
  type AuthzUser,
} from "@/lib/authz";

const studentOther: AuthzUser = {
  id: "u-other",
  role: "student",
  isActive: true,
  mustChangePassword: false,
  phone: "+919876543210",
};

const buyer: AuthzUser = { ...studentOther, id: "u-buyer" };
const seller: AuthzUser = { ...studentOther, id: "u-seller" };
const admin: AuthzUser = { ...studentOther, id: "u-admin", role: "admin" };
const notOnboarded: AuthzUser = { ...studentOther, id: "u-new", mustChangePassword: true };

const availableListing: AuthzListing = {
  id: "l-1",
  sellerId: seller.id,
  status: "available",
};

const reservedListing: AuthzListing = {
  id: "l-2",
  sellerId: seller.id,
  status: "reserved",
};

const proposedTrade: AuthzTrade = {
  id: "t-1",
  buyerId: buyer.id,
  sellerId: seller.id,
  status: "meetup_proposed",
  proposedBy: buyer.id,
  counterUsed: false,
};

const confirmedTrade: AuthzTrade = {
  ...proposedTrade,
  status: "meetup_confirmed",
};

describe("authz RBAC matrix", () => {
  it("blocks unauthenticated and non-onboarded users from app actions", () => {
    expect(canCreateListing(null)).toBe(false);
    expect(canCreateListing(notOnboarded)).toBe(false);
    expect(canChangeOwnCredentials(notOnboarded)).toBe(true);
    expect(canChangeOwnCredentials(null)).toBe(false);
  });

  it("enforces listing visibility and ownership rules", () => {
    expect(canViewListing(studentOther, availableListing)).toBe(true);
    expect(canViewListing(studentOther, reservedListing, buyer.id)).toBe(false);
    expect(canViewListing(buyer, reservedListing, buyer.id)).toBe(true);
    expect(canViewListing(seller, reservedListing, buyer.id)).toBe(true);
    expect(canViewListing(admin, reservedListing, buyer.id)).toBe(true);

    expect(canEditOrRemoveListing(seller, availableListing, false)).toBe(true);
    expect(canEditOrRemoveListing(seller, availableListing, true)).toBe(false);
    expect(canEditOrRemoveListing(studentOther, availableListing, false)).toBe(false);
    expect(canEditOrRemoveListing(admin, reservedListing, true)).toBe(true);
  });

  it("enforces Grab, Leave, Meetup, and Completion permissions", () => {
    expect(canGrab(studentOther, availableListing)).toBe(true);
    expect(canGrab(seller, availableListing)).toBe(false);
    expect(canGrab(admin, availableListing)).toBe(true);

    expect(canLeave(buyer, proposedTrade)).toBe(true);
    expect(canLeave(seller, proposedTrade)).toBe(false);

    expect(canProposeMeetup(buyer, { ...proposedTrade, status: "grabbed" })).toBe(true);
    expect(canCounterMeetup(seller, proposedTrade)).toBe(true);
    expect(canCounterMeetup(buyer, proposedTrade)).toBe(false);
    expect(canAcceptMeetup(seller, proposedTrade)).toBe(true);
    expect(canAcceptMeetup(buyer, proposedTrade)).toBe(false);

    expect(canConfirmReceived(buyer, confirmedTrade)).toBe(true);
    expect(canConfirmReceived(seller, confirmedTrade)).toBe(false);
    expect(canConfirmPaid(seller, confirmedTrade)).toBe(true);
    expect(canConfirmPaid(buyer, confirmedTrade)).toBe(false);
  });

  it("reveals phone only after meetup_confirmed (or to admin)", () => {
    expect(canSeePhone(buyer, proposedTrade)).toBe(false);
    expect(canSeePhone(seller, proposedTrade)).toBe(false);
    expect(canSeePhone(buyer, confirmedTrade)).toBe(true);
    expect(canSeePhone(seller, confirmedTrade)).toBe(true);
    expect(canSeePhone(studentOther, confirmedTrade)).toBe(false);
    expect(canSeePhone(admin, proposedTrade)).toBe(true);
  });

  it("enforces report and admin-only actions", () => {
    expect(canReportListing(studentOther, availableListing)).toBe(true);
    expect(canReportListing(seller, availableListing)).toBe(false);
    expect(canManageSpots(studentOther)).toBe(false);
    expect(canManageSpots(admin)).toBe(true);
    expect(canResolveDispute(studentOther)).toBe(false);
    expect(canResolveDispute(admin)).toBe(true);
  });
});
