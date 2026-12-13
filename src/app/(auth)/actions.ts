"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { clearSessionCookie, requireSessionUser, setSessionCookie } from "@/lib/auth";
import { recordKpiEvent } from "@/lib/kpi";
import {
  changeUserPassword,
  loginWithPrn,
  setUserPhone,
} from "@/lib/services/auth-service";
import type { ActionResult } from "@/lib/types/result";

async function getClientIp(): Promise<string> {
  const headerStore = await headers();
  const forwarded = headerStore.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return headerStore.get("x-real-ip") ?? "unknown";
}

export async function loginAction(
  _prevState: ActionResult<{ redirectTo: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ redirectTo: string }>> {
  const ip = await getClientIp();
  const result = await loginWithPrn(
    {
      prn: formData.get("prn"),
      password: formData.get("password"),
    },
    ip,
  );

  if (!result.ok) {
    return result;
  }

  await setSessionCookie(result.data.session);

  if (result.data.mustChangePassword) {
    redirect("/onboarding/password");
  }
  if (result.data.needsPhone) {
    redirect("/onboarding/phone");
  }
  redirect("/dashboard");
}

export async function changeOnboardingPasswordAction(
  _prevState: ActionResult<{ updated: true }> | null,
  formData: FormData,
): Promise<ActionResult<{ updated: true }>> {
  const user = await requireSessionUser();
  const result = await changeUserPassword(user.id, {
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
  });

  if (!result.ok) {
    return result;
  }

  await setSessionCookie(result.data.session);
  if (result.data.session.np) {
    redirect("/onboarding/phone");
  }
  redirect("/dashboard");
}

export async function setOnboardingPhoneAction(
  _prevState: ActionResult<{ phone: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ phone: string }>> {
  const user = await requireSessionUser();
  const result = await setUserPhone(user.id, {
    phone: formData.get("phone"),
  });

  if (!result.ok) {
    return result;
  }

  await setSessionCookie(result.data.session);
  await recordKpiEvent("onboarding_completed");
  redirect("/dashboard");
}

export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
  redirect("/login");
}
