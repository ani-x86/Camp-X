"use server";

import type { TradeStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { requireOnboardedUser } from "@/lib/auth";
import { toggleWishlistItem } from "@/lib/db/wishlist";
import { recordKpiEvent } from "@/lib/kpi";
import {
  confirmTradeCompletion,
  grabListing,
  leaveTrade,
  proposeMeetup,
  respondMeetup,
} from "@/lib/services/trade-service";
import type { ActionResult } from "@/lib/types/result";

export async function grabListingAction(
  listingId: string,
): Promise<ActionResult<{ tradeId: string }>> {
  const user = await requireOnboardedUser();
  const result = await grabListing(user, { listingId });
  if (result.ok) {
    await recordKpiEvent("grab");
    revalidatePath("/dashboard");
    revalidatePath(`/listings/${listingId}`);
    revalidatePath("/purchases");
  }
  return result;
}

export async function leaveTradeAction(
  tradeId: string,
  listingId: string,
  reason?: string,
): Promise<ActionResult<{ tradeId: string }>> {
  const user = await requireOnboardedUser();
  const result = await leaveTrade(user, { tradeId, ...(reason ? { reason } : {}) });
  if (result.ok) {
    await recordKpiEvent("leave");
    revalidatePath("/dashboard");
    revalidatePath(`/listings/${listingId}`);
    revalidatePath("/purchases");
  }
  return result;
}

export async function proposeMeetupAction(input: {
  tradeId: string;
  listingId: string;
  spotId: string;
  meetAt: string;
}): Promise<ActionResult<{ tradeId: string }>> {
  const user = await requireOnboardedUser();
  const result = await proposeMeetup(user, {
    tradeId: input.tradeId,
    spotId: input.spotId,
    meetAt: input.meetAt,
  });
  if (result.ok) {
    revalidatePath(`/listings/${input.listingId}`);
    revalidatePath("/purchases");
  }
  return result;
}

export async function respondMeetupAction(input: {
  tradeId: string;
  listingId: string;
  decision: "accept" | "counter";
  spotId?: string;
  meetAt?: string;
}): Promise<ActionResult<{ tradeId: string }>> {
  const user = await requireOnboardedUser();
  const result = await respondMeetup(user, {
    tradeId: input.tradeId,
    decision: input.decision,
    ...(input.spotId ? { spotId: input.spotId } : {}),
    ...(input.meetAt ? { meetAt: input.meetAt } : {}),
  });
  if (result.ok) {
    if (input.decision === "accept") {
      await recordKpiEvent("meetup_confirmed");
    }
    revalidatePath(`/listings/${input.listingId}`);
    revalidatePath("/purchases");
  }
  return result;
}

export async function confirmReceivedAction(
  tradeId: string,
  listingId?: string,
): Promise<ActionResult<{ status: TradeStatus }>> {
  const user = await requireOnboardedUser();
  const result = await confirmTradeCompletion(user, { tradeId }, "received");
  if (result.ok) {
    if (result.data.status === "completed") {
      await recordKpiEvent("trade_completed");
    }
    revalidatePath("/purchases");
    revalidatePath("/dashboard");
    if (listingId) {
      revalidatePath(`/listings/${listingId}`);
    }
  }
  return result;
}

export async function confirmPaidAction(
  tradeId: string,
  listingId?: string,
): Promise<ActionResult<{ status: TradeStatus }>> {
  const user = await requireOnboardedUser();
  const result = await confirmTradeCompletion(user, { tradeId }, "paid");
  if (result.ok) {
    if (result.data.status === "completed") {
      await recordKpiEvent("trade_completed");
    }
    revalidatePath("/purchases");
    revalidatePath("/dashboard");
    if (listingId) {
      revalidatePath(`/listings/${listingId}`);
    }
  }
  return result;
}

export async function toggleWishlistAction(listingId: string): Promise<{ saved: boolean }> {
  const user = await requireOnboardedUser();
  const res = await toggleWishlistItem(user.id, listingId);
  revalidatePath(`/listings/${listingId}`);
  return res;
}
