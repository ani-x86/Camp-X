import { z } from "zod";

const PRN_REGEX = /^[0-9]{9}$/;
const INDIAN_MOBILE_REGEX = /^\+91[6-9][0-9]{9}$/;

export function normalizeIndianPhone(raw: string): string {
  const digitsOnly = raw.replace(/[\s\-()]/g, "");
  if (digitsOnly.startsWith("+91")) {
    return digitsOnly;
  }
  if (digitsOnly.startsWith("91") && digitsOnly.length === 12) {
    return `+${digitsOnly}`;
  }
  if (digitsOnly.startsWith("0") && digitsOnly.length === 11) {
    return `+91${digitsOnly.slice(1)}`;
  }
  if (digitsOnly.length === 10) {
    return `+91${digitsOnly}`;
  }
  return digitsOnly;
}

export const prnSchema = z
  .string()
  .trim()
  .regex(PRN_REGEX, "PRN must be exactly 9 digits");

export const loginSchema = z
  .object({
    prn: prnSchema,
    password: z.string().min(1, "Password is required").max(128, "Password too long"),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required").max(128),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .max(128, "New password must be at most 128 characters"),
  })
  .strict();

export const setPhoneSchema = z
  .object({
    phone: z
      .string()
      .trim()
      .transform(normalizeIndianPhone)
      .refine((val) => INDIAN_MOBILE_REGEX.test(val), {
        message: "Enter a valid 10-digit Indian mobile number starting with 6–9",
      }),
  })
  .strict();

export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type SetPhoneInput = z.infer<typeof setPhoneSchema>;
