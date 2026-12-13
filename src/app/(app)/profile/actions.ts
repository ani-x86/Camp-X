"use server";

import { revalidatePath } from "next/cache";
import { requireOnboardedUser, setSessionCookie } from "@/lib/auth";
import { changeUserPassword, setUserPhone } from "@/lib/services/auth-service";
import type { ActionResult } from "@/lib/types/result";

export async function updateProfilePhoneAction(
  _prevState: ActionResult<{ phone: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ phone: string }>> {
  const user = await requireOnboardedUser();
  const result = await setUserPhone(user.id, {
    phone: formData.get("phone"),
  });

  if (!result.ok) {
    return result;
  }

  await setSessionCookie(result.data.session);
  revalidatePath("/profile");
  return { ok: true, data: { phone: result.data.phone } };
}

export async function updateProfilePasswordAction(
  _prevState: ActionResult<{ updated: true }> | null,
  formData: FormData,
): Promise<ActionResult<{ updated: true }>> {
  const user = await requireOnboardedUser();
  const result = await changeUserPassword(user.id, {
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
  });

  if (!result.ok) {
    return result;
  }

  await setSessionCookie(result.data.session);
  revalidatePath("/profile");
  return { ok: true, data: { updated: true } };
}
