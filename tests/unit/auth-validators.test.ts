import { describe, expect, it } from "vitest";
import {
  changePasswordSchema,
  loginSchema,
  normalizeIndianPhone,
  setPhoneSchema,
} from "@/lib/validators/auth";

describe("auth validators", () => {
  it("validates 9-digit PRN and password", () => {
    expect(loginSchema.safeParse({ prn: "241107001", password: "secret" }).success).toBe(true);
    expect(loginSchema.safeParse({ prn: "12345", password: "secret" }).success).toBe(false);
    expect(loginSchema.safeParse({ prn: "241107001", password: "a", extra: 1 }).success).toBe(false);
  });

  it("enforces minimum 8 chars on new password", () => {
    expect(
      changePasswordSchema.safeParse({ currentPassword: "old", newPassword: "short" }).success,
    ).toBe(false);
    expect(
      changePasswordSchema.safeParse({ currentPassword: "old", newPassword: "validPass1" }).success,
    ).toBe(true);
  });

  it("normalizes Indian mobile numbers to +91XXXXXXXXXX", () => {
    expect(normalizeIndianPhone("98765 43210")).toBe("+919876543210");
    expect(normalizeIndianPhone("09876543210")).toBe("+919876543210");
    expect(normalizeIndianPhone("+91 9876543210")).toBe("+919876543210");

    const valid = setPhoneSchema.safeParse({ phone: "09876543210" });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.phone).toBe("+919876543210");
    }

    expect(setPhoneSchema.safeParse({ phone: "1234567890" }).success).toBe(false);
    expect(setPhoneSchema.safeParse({ phone: "98765" }).success).toBe(false);
  });
});
