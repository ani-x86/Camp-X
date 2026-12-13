"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createAdminSpotAction, toggleAdminSpotAction } from "@/app/(app)/admin/actions";
import { ImageUploader, type UploadedImageRef } from "@/components/image-uploader";
import type { AdminSpotRow } from "@/lib/db/admin";

export function SpotsManager({ spots }: { spots: AdminSpotRow[] }): React.JSX.Element {
  const router = useRouter();
  const [name, setName] = useState("");
  const [images, setImages] = useState<UploadedImageRef[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function handleCreate(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!images[0]) {
      setError("Upload a spot image first.");
      return;
    }
    setError(null);
    setIsPending(true);
    try {
      const res = await createAdminSpotAction({ name, imageUrl: images[0].url });
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setName("");
      setImages([]);
      router.refresh();
    } finally {
      setIsPending(false);
    }
  }

  async function handleToggle(spotId: string, isActive: boolean): Promise<void> {
    setError(null);
    setIsPending(true);
    try {
      const res = await toggleAdminSpotAction({ spotId, isActive });
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      router.refresh();
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="space-y-6">
      {error ? (
        <p role="alert" aria-live="polite" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}

      <form
        onSubmit={(e) => void handleCreate(e)}
        className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <h2 className="font-mono text-base font-semibold">Add new meeting spot</h2>
        <ImageUploader images={images} onChange={setImages} maxImages={1} />
        <div className="space-y-1">
          <label htmlFor="spot-name" className="block text-sm font-medium">
            Spot name
          </label>
          <input
            id="spot-name"
            required
            minLength={2}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Main Gate Gazebo"
            className="min-h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="min-h-11 rounded-lg bg-[var(--accent-primary)] px-4 text-sm font-medium text-white disabled:opacity-60"
        >
          {isPending ? "Saving..." : "Add spot"}
        </button>
      </form>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {spots.map((spot) => (
          <div
            key={spot.id}
            className="flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <div className="relative aspect-[4/3] w-full bg-[var(--bg-elevated)]">
              <Image
                src={spot.imageUrl}
                alt={spot.name}
                fill
                sizes="(max-width: 640px) 100vw, 33vw"
                className="object-cover"
              />
            </div>
            <div className="flex items-center justify-between gap-2 p-3">
              <span className="text-sm font-medium">{spot.name}</span>
              <button
                type="button"
                disabled={isPending}
                onClick={() => void handleToggle(spot.id, !spot.isActive)}
                className={`min-h-9 rounded-lg px-3 text-xs font-medium ${
                  spot.isActive
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                }`}
              >
                {spot.isActive ? "Active" : "Disabled"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
