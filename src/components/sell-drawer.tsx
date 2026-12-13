"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { createListingAction, updateListingAction } from "@/app/(app)/dashboard/actions";
import { ImageUploader, type UploadedImageRef } from "@/components/image-uploader";
import { CATEGORY_LABELS, CONDITION_LABELS } from "@/lib/listing-labels";
import {
  LISTING_CATEGORIES,
  LISTING_CONDITIONS,
  type ListingCategoryValue,
  type ListingConditionValue,
} from "@/lib/validators/listing";

export interface SellDrawerInitialListing {
  id: string;
  title: string;
  description: string;
  category: ListingCategoryValue;
  condition: ListingConditionValue;
  price: number;
  images: UploadedImageRef[];
}

export function SellDrawer({
  open,
  onClose,
  onSaved,
  initialListing,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  initialListing?: SellDrawerInitialListing;
}): React.JSX.Element | null {
  const [title, setTitle] = useState(initialListing?.title ?? "");
  const [description, setDescription] = useState(initialListing?.description ?? "");
  const [category, setCategory] = useState<ListingCategoryValue>(
    initialListing?.category ?? "books",
  );
  const [condition, setCondition] = useState<ListingConditionValue>(
    initialListing?.condition ?? "good",
  );
  const [price, setPrice] = useState(initialListing ? String(initialListing.price) : "");
  const [images, setImages] = useState<UploadedImageRef[]>(initialListing?.images ?? []);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  if (!open) {
    return null;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setIsSaving(true);
    try {
      const payload = {
        title,
        description,
        category,
        condition,
        price: Number(price),
        images,
      };
      const result = initialListing
        ? await updateListingAction(initialListing.id, payload)
        : await createListingAction(payload);
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      onSaved();
      onClose();
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={initialListing ? "Edit listing" : "Sell an item"}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-mono text-xl font-bold">
            {initialListing ? "Edit listing" : "Sell an item"}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg hover:bg-[var(--bg-elevated)]"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {error ? (
            <div
              role="alert"
              aria-live="polite"
              className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400"
            >
              {error}
            </div>
          ) : null}

          <ImageUploader images={images} onChange={setImages} />

          <div className="space-y-1.5">
            <label htmlFor="sell-title" className="block text-sm font-medium">
              Title
            </label>
            <input
              id="sell-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              minLength={3}
              maxLength={80}
              required
              placeholder="e.g. Engineering Mathematics III Textbook"
              className="min-h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="sell-category" className="block text-sm font-medium">
                Category
              </label>
              <select
                id="sell-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ListingCategoryValue)}
                className="min-h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
              >
                {LISTING_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sell-condition" className="block text-sm font-medium">
                Condition
              </label>
              <select
                id="sell-condition"
                value={condition}
                onChange={(e) => setCondition(e.target.value as ListingConditionValue)}
                className="min-h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
              >
                {LISTING_CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {CONDITION_LABELS[cond]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sell-price" className="block text-sm font-medium">
              Price (₹)
            </label>
            <input
              id="sell-price"
              type="number"
              min={0}
              max={100000}
              step={1}
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="min-h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sell-description" className="block text-sm font-medium">
              Description
            </label>
            <textarea
              id="sell-description"
              rows={3}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Condition details, edition, accessories included..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-sm outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="min-h-11 w-full rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {isSaving ? "Saving..." : initialListing ? "Save changes" : "Publish listing"}
          </button>
        </form>
      </div>
    </div>
  );
}
