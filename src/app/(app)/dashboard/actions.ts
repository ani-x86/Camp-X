"use server";

import { revalidatePath } from "next/cache";
import { requireOnboardedUser } from "@/lib/auth";
import { recordKpiEvent } from "@/lib/kpi";
import { createListing, removeListing, updateListing } from "@/lib/services/listing-service";
import type { ActionResult } from "@/lib/types/result";

export async function createListingAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const user = await requireOnboardedUser();
  const result = await createListing(user, input);
  if (result.ok) {
    await recordKpiEvent("listing_created");
    revalidatePath("/dashboard");
  }
  return result;
}

export async function updateListingAction(
  listingId: string,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const user = await requireOnboardedUser();
  const result = await updateListing(user, listingId, input);
  if (result.ok) {
    revalidatePath("/dashboard");
    revalidatePath(`/listings/${listingId}`);
  }
  return result;
}

export async function removeListingAction(
  listingId: string,
): Promise<ActionResult<{ id: string }>> {
  const user = await requireOnboardedUser();
  const result = await removeListing(user, listingId);
  if (result.ok) {
    revalidatePath("/dashboard");
    revalidatePath(`/listings/${listingId}`);
  }
  return result;
}
