import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
} from "@/lib/auth-token";
import { findUserSessionById, type UserSessionRow } from "@/lib/db/users";

export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await signSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSessionUser(): Promise<UserSessionRow | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }

  const payload = await verifySessionToken(token);
  if (!payload) {
    return null;
  }

  const user = await findUserSessionById(payload.sub);
  if (!user || !user.isActive || user.tokenVersion !== payload.tv) {
    return null;
  }

  return user;
}

export async function requireSessionUser(): Promise<UserSessionRow> {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requireOnboardedUser(): Promise<UserSessionRow> {
  const user = await requireSessionUser();
  if (user.mustChangePassword) {
    redirect("/onboarding/password");
  }
  if (user.phone === null) {
    redirect("/onboarding/phone");
  }
  return user;
}
