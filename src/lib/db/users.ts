import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export const userAuthSelect = {
  id: true,
  prn: true,
  passwordHash: true,
  role: true,
  tokenVersion: true,
  mustChangePassword: true,
  phone: true,
  failedLogins: true,
  lockedUntil: true,
  isActive: true,
} satisfies Prisma.UserSelect;

export const userSessionSelect = {
  id: true,
  prn: true,
  role: true,
  tokenVersion: true,
  mustChangePassword: true,
  phone: true,
  isActive: true,
} satisfies Prisma.UserSelect;

export const userOwnProfileSelect = {
  id: true,
  prn: true,
  fullName: true,
  rollNo: true,
  year: true,
  joinYear: true,
  endYear: true,
  collegeName: true,
  phone: true,
  role: true,
  mustChangePassword: true,
  branch: {
    select: {
      code: true,
      name: true,
    },
  },
  localGuardian: {
    select: {
      name: true,
    },
  },
} satisfies Prisma.UserSelect;

export type UserAuthRow = Prisma.UserGetPayload<{ select: typeof userAuthSelect }>;
export type UserSessionRow = Prisma.UserGetPayload<{ select: typeof userSessionSelect }>;
export type UserOwnProfileRow = Prisma.UserGetPayload<{ select: typeof userOwnProfileSelect }>;

export async function findUserForAuthByPrn(prn: string): Promise<UserAuthRow | null> {
  return prisma.user.findUnique({
    where: { prn },
    select: userAuthSelect,
  });
}

export async function findUserForAuthById(id: string): Promise<UserAuthRow | null> {
  return prisma.user.findUnique({
    where: { id },
    select: userAuthSelect,
  });
}

export async function findUserSessionById(id: string): Promise<UserSessionRow | null> {
  return prisma.user.findUnique({
    where: { id },
    select: userSessionSelect,
  });
}

export async function findOwnProfileById(id: string): Promise<UserOwnProfileRow | null> {
  return prisma.user.findUnique({
    where: { id },
    select: userOwnProfileSelect,
  });
}

export async function recordFailedLogin(
  id: string,
  failedLogins: number,
  lockedUntil: Date | null,
): Promise<void> {
  await prisma.user.update({
    where: { id },
    data: { failedLogins, lockedUntil },
  });
}

export async function resetLoginFailures(id: string): Promise<void> {
  await prisma.user.update({
    where: { id },
    data: { failedLogins: 0, lockedUntil: null },
  });
}

export async function updatePasswordAndBumpTokenVersion(
  id: string,
  passwordHash: string,
): Promise<UserSessionRow> {
  return prisma.user.update({
    where: { id },
    data: {
      passwordHash,
      mustChangePassword: false,
      tokenVersion: { increment: 1 },
    },
    select: userSessionSelect,
  });
}

export async function updateUserPhone(id: string, phone: string): Promise<UserSessionRow> {
  return prisma.user.update({
    where: { id },
    data: { phone },
    select: userSessionSelect,
  });
}
