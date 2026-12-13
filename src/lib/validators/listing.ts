import { z } from "zod";

export const LISTING_CATEGORIES = [
  "books",
  "electronics",
  "lab_gear",
  "stationery",
  "hostel",
  "clothing",
  "other",
] as const;

export const LISTING_CONDITIONS = ["new", "like_new", "good", "fair"] as const;

export const listingCategorySchema = z.enum(LISTING_CATEGORIES);
export const listingConditionSchema = z.enum(LISTING_CONDITIONS);

function stripControlChars(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, "").trim();
}

export const listingImageRefSchema = z
  .object({
    cloudinaryPublicId: z
      .string()
      .trim()
      .min(1)
      .refine((id) => id.startsWith("campx/listings/"), {
        message: "Invalid image public_id prefix",
      }),
    url: z
      .string()
      .trim()
      .url("Invalid image URL")
      .refine((url) => url.startsWith("https://"), {
        message: "Image URL must use HTTPS",
      }),
  })
  .strict();

export const createListingSchema = z
  .object({
    title: z
      .string()
      .transform(stripControlChars)
      .pipe(z.string().min(3, "Title must be 3–80 characters").max(80, "Title must be 3–80 characters")),
    description: z
      .string()
      .transform(stripControlChars)
      .pipe(z.string().max(1000, "Description must be at most 1000 characters"))
      .default(""),
    category: listingCategorySchema,
    condition: listingConditionSchema,
    price: z.coerce
      .number()
      .int("Price must be a whole rupee amount")
      .min(0, "Price cannot be negative")
      .max(100000, "Price cannot exceed ₹1,00,000"),
    images: z
      .array(listingImageRefSchema)
      .min(1, "Add at least 1 image")
      .max(5, "Maximum 5 images allowed"),
  })
  .strict();

export const updateListingSchema = createListingSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: "Provide at least one field to update" },
);

export const listingFeedQuerySchema = z
  .object({
    cursor: z.string().trim().optional(),
    q: z
      .string()
      .transform(stripControlChars)
      .pipe(z.string().max(80))
      .optional(),
    category: listingCategorySchema.optional(),
    min: z.coerce.number().int().min(0).max(100000).optional(),
    max: z.coerce.number().int().min(0).max(100000).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export type ListingCategoryValue = z.infer<typeof listingCategorySchema>;
export type ListingConditionValue = z.infer<typeof listingConditionSchema>;
export type CreateListingInput = z.infer<typeof createListingSchema>;
export type UpdateListingInput = z.infer<typeof updateListingSchema>;
export type ListingFeedQuery = z.infer<typeof listingFeedQuerySchema>;
