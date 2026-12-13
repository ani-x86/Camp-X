"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { requireOnboardedUser } from "@/lib/auth";
import {
  addAdminSpot,
  reportListing,
  resolveAdminDispute,
  setAdminSpotActive,
  takedownReportedListing,
} from "@/lib/services/admin-service";
import type { ActionResult } from "@/lib/types/result";

export async function submitListingReportAction(input: {
  listingId: string;
  reason: string;
}): Promise<ActionResult<{ id: string }>> {
  const user = await requireOnboardedUser();
  return reportListing(user, input);
}

export async function createAdminSpotAction(input: {
  name: string;
  imageUrl: string;
}): Promise<ActionResult<{ id: string }>> {
  const user = await requireOnboardedUser();
  const res = await addAdminSpot(user, input);
  if (res.ok) {
    revalidateTag("spots");
    revalidatePath("/admin/spots");
  }
  return res;
}

export async function toggleAdminSpotAction(input: {
  spotId: string;
  isActive: boolean;
}): Promise<ActionResult<{ updated: true }>> {
  const user = await requireOnboardedUser();
  const res = await setAdminSpotActive(user, input);
  if (res.ok) {
    revalidateTag("spots");
    revalidatePath("/admin/spots");
  }
  return res;
}

export async function takedownListingAction(input: {
  listingId: string;
  reason: string;
}): Promise<ActionResult<{ removed: true }>> {
  const user = await requireOnboardedUser();
  const res = await takedownReportedListing(user, input);
  if (res.ok) {
    revalidatePath("/admin/reports");
    revalidatePath("/dashboard");
  }
  return res;
}

export async function resolveDisputeAction(input: {
  tradeId: string;
  resolution: "complete" | "cancel";
  note: string;
}): Promise<ActionResult<{ resolved: true }>> {
  const user = await requireOnboardedUser();
  const res = await resolveAdminDispute(user, input);
  if (res.ok) {
    revalidatePath("/admin/disputes");
    revalidatePath("/purchases");
    revalidatePath("/dashboard");
  }
  return res;
}
