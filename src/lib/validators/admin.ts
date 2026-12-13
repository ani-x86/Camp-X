import { z } from "zod";

function stripControlChars(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, "").trim();
}

export const reportListingSchema = z
  .object({
    listingId: z.string().uuid("Invalid listing ID"),
    reason: z
      .string()
      .transform(stripControlChars)
      .pipe(z.string().min(5, "Reason must be 5–500 characters").max(500)),
  })
  .strict();

export const createSpotSchema = z
  .object({
    name: z
      .string()
      .transform(stripControlChars)
      .pipe(z.string().min(2, "Spot name must be 2–80 characters").max(80)),
    imageUrl: z
      .string()
      .trim()
      .refine((url) => url.startsWith("https://") || url.startsWith("/spots/"), {
        message: "Image URL must be HTTPS or /spots/ path",
      }),
  })
  .strict();

export const toggleSpotSchema = z
  .object({
    spotId: z.string().uuid("Invalid spot ID"),
    isActive: z.boolean(),
  })
  .strict();

export const takedownListingSchema = z
  .object({
    listingId: z.string().uuid("Invalid listing ID"),
    reason: z
      .string()
      .transform(stripControlChars)
      .pipe(z.string().min(3, "Reason must be 3–300 characters").max(300)),
  })
  .strict();

export const resolveDisputeSchema = z
  .object({
    tradeId: z.string().uuid("Invalid trade ID"),
    resolution: z.enum(["complete", "cancel"]),
    note: z
      .string()
      .transform(stripControlChars)
      .pipe(z.string().min(3, "Note must be 3–300 characters").max(300)),
  })
  .strict();
