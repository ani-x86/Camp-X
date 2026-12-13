import { describe, expect, it, vi } from "vitest";
import type { UserAuthRow, UserOwnProfileRow } from "@/lib/db/users";
import { toOwnProfileDto } from "@/lib/mappers/user";
import {
  changeUserPassword,
  loginWithPrn,
  setUserPhone,
  type AuthServiceDeps,
} from "@/lib/services/auth-service";

function makeUser(overrides: Partial<UserAuthRow> = {}): UserAuthRow {
  return {
    id: "user-1",
    prn: "241107001",
    passwordHash: "hashed-secret",
    role: "student",
    tokenVersion: 0,
    mustChangePassword: true,
    phone: null,
    failedLogins: 0,
    lockedUntil: null,
    isActive: true,
    ...overrides,
  };
}

function makeDeps(user: UserAuthRow | null, overrides: Partial<AuthServiceDeps> = {}): AuthServiceDeps {
  return {
    findByPrn: vi.fn().mockResolvedValue(user),
    findById: vi.fn().mockResolvedValue(user),
    recordFailedLogin: vi.fn().mockResolvedValue(undefined),
    resetLoginFailures: vi.fn().mockResolvedValue(undefined),
    updatePassword: vi.fn().mockResolvedValue({
      id: user?.id ?? "user-1",
      prn: user?.prn ?? "241107001",
      role: "student",
      tokenVersion: (user?.tokenVersion ?? 0) + 1,
      mustChangePassword: false,
      phone: user?.phone ?? null,
      isActive: true,
    }),
    updatePhone: vi.fn().mockResolvedValue({
      id: user?.id ?? "user-1",
      prn: user?.prn ?? "241107001",
      role: "student",
      tokenVersion: user?.tokenVersion ?? 0,
      mustChangePassword: false,
      phone: "+919876543210",
      isActive: true,
    }),
    checkRateLimit: vi.fn().mockResolvedValue({ allowed: true, resetAtMs: Date.now() }),
    verifyPassword: vi.fn().mockResolvedValue(true),
    hashPassword: vi.fn().mockResolvedValue("new-argon2-hash"),
    now: () => new Date("2026-12-13T10:00:00Z"),
    ...overrides,
  };
}

describe("auth-service", () => {
  it("logs in valid user and returns onboarding flags", async () => {
    const deps = makeDeps(makeUser());
    const result = await loginWithPrn({ prn: "241107001", password: "initPass1!" }, "1.2.3.4", deps);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.mustChangePassword).toBe(true);
      expect(result.data.needsPhone).toBe(true);
      expect(result.data.session.tv).toBe(0);
    }
  });

  it("locks account on 5th failure and rejects 6th attempt as LOCKED", async () => {
    const user = makeUser({ failedLogins: 4 });
    const deps = makeDeps(user, { verifyPassword: vi.fn().mockResolvedValue(false) });

    const fifth = await loginWithPrn({ prn: "241107001", password: "wrong" }, "1.2.3.4", deps);
    expect(fifth.ok).toBe(false);
    if (!fifth.ok) {
      expect(fifth.error.code).toBe("LOCKED");
    }

    const lockedUser = makeUser({
      failedLogins: 5,
      lockedUntil: new Date("2026-12-13T10:15:00Z"),
    });
    const sixth = await loginWithPrn(
      { prn: "241107001", password: "correct" },
      "1.2.3.4",
      makeDeps(lockedUser),
    );
    expect(sixth.ok).toBe(false);
    if (!sixth.ok) {
      expect(sixth.error.code).toBe("LOCKED");
    }
  });

  it("rejects rate-limited login attempts", async () => {
    const deps = makeDeps(makeUser(), {
      checkRateLimit: vi.fn().mockResolvedValue({ allowed: false, resetAtMs: Date.now() + 1000 }),
    });
    const result = await loginWithPrn({ prn: "241107001", password: "pass" }, "1.2.3.4", deps);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("RATE_LIMITED");
    }
  });

  it("rejects password containing PRN and bumps token_version on valid change", async () => {
    const deps = makeDeps(makeUser());

    const withPrn = await changeUserPassword(
      "user-1",
      { currentPassword: "old", newPassword: "pass241107001!" },
      deps,
    );
    expect(withPrn.ok).toBe(false);
    if (!withPrn.ok) {
      expect(withPrn.error.code).toBe("WEAK_PASSWORD");
    }

    const valid = await changeUserPassword(
      "user-1",
      { currentPassword: "old", newPassword: "StrongPassword#99" },
      deps,
    );
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.session.tv).toBe(1);
      expect(valid.data.session.mcp).toBe(false);
    }
  });

  it("normalizes and saves Indian phone number", async () => {
    const deps = makeDeps(makeUser({ mustChangePassword: false }));
    const res = await setUserPhone("user-1", { phone: "09876543210" }, deps);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.phone).toBe("+919876543210");
      expect(res.data.session.np).toBe(false);
    }
  });

  it("maps own profile without exposing passwordHash", () => {
    const row: UserOwnProfileRow = {
      id: "user-1",
      prn: "241107001",
      fullName: "MALI AADITYA DILIP",
      rollNo: 1,
      year: 3,
      joinYear: 2024,
      endYear: 2028,
      collegeName: "R.C.Patil Institute of Technology Shirpur",
      phone: "+919876543210",
      role: "student",
      mustChangePassword: false,
      branch: { code: "AIML", name: "Artificial Intelligence and Machine Learning" },
      localGuardian: { name: "P.B.Baviskar" },
    };

    const dto = toOwnProfileDto(row);
    expect(dto.fullName).toBe("Mali Aaditya Dilip");
    expect(dto.localGuardianName).toBe("P.B.Baviskar");
    expect("passwordHash" in dto).toBe(false);
  });
});
