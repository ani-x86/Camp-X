import { Prisma } from "@prisma/client";
import argon2 from "argon2";
import type { SessionPayload } from "@/lib/auth-token";
import {
  findUserForAuthById,
  findUserForAuthByPrn,
  recordFailedLogin,
  resetLoginFailures,
  updatePasswordAndBumpTokenVersion,
  updateUserPhone,
  type UserAuthRow,
  type UserSessionRow,
} from "@/lib/db/users";
import { checkLoginRateLimit } from "@/lib/ratelimit";
import { err, ok, type ActionResult } from "@/lib/types/result";
import { changePasswordSchema, loginSchema, setPhoneSchema } from "@/lib/validators/auth";

const MAX_FAILED_LOGINS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const DUMMY_HASH =
  "$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHRmb3JkdW1teQ$7k9sY5Z2xK0eQ5d5J8r2qQ6P3W7n9X1L4v8Z2R6K0sM";

export interface AuthServiceDeps {
  findByPrn: (prn: string) => Promise<UserAuthRow | null>;
  findById: (id: string) => Promise<UserAuthRow | null>;
  recordFailedLogin: (id: string, failedLogins: number, lockedUntil: Date | null) => Promise<void>;
  resetLoginFailures: (id: string) => Promise<void>;
  updatePassword: (id: string, passwordHash: string) => Promise<UserSessionRow>;
  updatePhone: (id: string, phone: string) => Promise<UserSessionRow>;
  checkRateLimit: (ip: string, prn: string) => Promise<{ allowed: boolean; resetAtMs: number }>;
  verifyPassword: (hash: string, plain: string) => Promise<boolean>;
  hashPassword: (plain: string) => Promise<string>;
  now: () => Date;
}

const defaultDeps: AuthServiceDeps = {
  findByPrn: findUserForAuthByPrn,
  findById: findUserForAuthById,
  recordFailedLogin,
  resetLoginFailures,
  updatePassword: updatePasswordAndBumpTokenVersion,
  updatePhone: updateUserPhone,
  checkRateLimit: checkLoginRateLimit,
  verifyPassword: (hash, plain) => argon2.verify(hash, plain),
  hashPassword: (plain) => argon2.hash(plain, { type: argon2.argon2id }),
  now: () => new Date(),
};

export interface LoginOutcome {
  session: SessionPayload;
  mustChangePassword: boolean;
  needsPhone: boolean;
}

export async function loginWithPrn(
  input: unknown,
  ip: string,
  deps: AuthServiceDeps = defaultDeps,
): Promise<ActionResult<LoginOutcome>> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return err("VALIDATION", "Enter a valid 9-digit PRN and password");
  }

  const { prn, password } = parsed.data;
  const rate = await deps.checkRateLimit(ip, prn);
  if (!rate.allowed) {
    return err("RATE_LIMITED", "Too many login attempts. Please try again in 15 minutes.");
  }

  const user = await deps.findByPrn(prn);
  const currentTime = deps.now();

  if (!user) {
    await deps.verifyPassword(DUMMY_HASH, password).catch(() => false);
    return err("INVALID_CREDENTIALS", "Invalid PRN or password");
  }

  if (!user.isActive) {
    return err("INVALID_CREDENTIALS", "Invalid PRN or password");
  }

  if (user.lockedUntil && user.lockedUntil > currentTime) {
    return err("LOCKED", "Account temporarily locked due to failed attempts. Try again later.");
  }

  const passwordValid = await deps.verifyPassword(user.passwordHash, password).catch(() => false);
  if (!passwordValid) {
    const nextFailures =
      user.lockedUntil && user.lockedUntil <= currentTime ? 1 : user.failedLogins + 1;
    const lockedUntil =
      nextFailures >= MAX_FAILED_LOGINS
        ? new Date(currentTime.getTime() + LOCK_DURATION_MS)
        : null;
    await deps.recordFailedLogin(user.id, nextFailures, lockedUntil);

    if (lockedUntil) {
      return err("LOCKED", "Account temporarily locked due to failed attempts. Try again later.");
    }
    return err("INVALID_CREDENTIALS", "Invalid PRN or password");
  }

  if (user.failedLogins > 0 || user.lockedUntil !== null) {
    await deps.resetLoginFailures(user.id);
  }

  const needsPhone = user.phone === null;
  return ok({
    session: {
      sub: user.id,
      role: user.role,
      tv: user.tokenVersion,
      mcp: user.mustChangePassword,
      np: needsPhone,
    },
    mustChangePassword: user.mustChangePassword,
    needsPhone,
  });
}

export async function changeUserPassword(
  userId: string,
  input: unknown,
  deps: AuthServiceDeps = defaultDeps,
): Promise<ActionResult<{ session: SessionPayload }>> {
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid password input";
    return err("VALIDATION", firstIssue);
  }

  const { currentPassword, newPassword } = parsed.data;
  const user = await deps.findById(userId);
  if (!user || !user.isActive) {
    return err("UNAUTHORIZED", "Session is no longer valid");
  }

  const matchesCurrent = await deps.verifyPassword(user.passwordHash, currentPassword).catch(() => false);
  if (!matchesCurrent) {
    return err("INVALID_CREDENTIALS", "Current password is incorrect");
  }

  if (newPassword === currentPassword) {
    return err("WEAK_PASSWORD", "New password must be different from your current password");
  }

  if (newPassword.includes(user.prn)) {
    return err("WEAK_PASSWORD", "New password must not contain your PRN");
  }

  const newHash = await deps.hashPassword(newPassword);
  const updated = await deps.updatePassword(user.id, newHash);

  return ok({
    session: {
      sub: updated.id,
      role: updated.role,
      tv: updated.tokenVersion,
      mcp: updated.mustChangePassword,
      np: updated.phone === null,
    },
  });
}

export async function setUserPhone(
  userId: string,
  input: unknown,
  deps: AuthServiceDeps = defaultDeps,
): Promise<ActionResult<{ session: SessionPayload; phone: string }>> {
  const parsed = setPhoneSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid phone number";
    return err("VALIDATION", firstIssue, { phone: firstIssue });
  }

  const user = await deps.findById(userId);
  if (!user || !user.isActive) {
    return err("UNAUTHORIZED", "Session is no longer valid");
  }

  try {
    const updated = await deps.updatePhone(user.id, parsed.data.phone);
    return ok({
      phone: parsed.data.phone,
      session: {
        sub: updated.id,
        role: updated.role,
        tv: updated.tokenVersion,
        mcp: updated.mustChangePassword,
        np: updated.phone === null,
      },
    });
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return err("VALIDATION", "This phone number is already registered", {
        phone: "This phone number is already registered",
      });
    }
    throw error;
  }
}
