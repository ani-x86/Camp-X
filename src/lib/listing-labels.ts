import type { ListingCategoryValue, ListingConditionValue } from "@/lib/validators/listing";

export const CATEGORY_LABELS: Record<ListingCategoryValue, string> = {
  books: "Books",
  electronics: "Electronics",
  lab_gear: "Lab Gear",
  stationery: "Stationery",
  hostel: "Hostel",
  clothing: "Clothing",
  other: "Other",
};

export const CONDITION_LABELS: Record<ListingConditionValue, string> = {
  new: "New",
  like_new: "Like New",
  good: "Good",
  fair: "Fair",
};

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}
