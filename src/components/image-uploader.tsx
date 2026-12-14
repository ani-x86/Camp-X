"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { redactCloudinaryApiKey } from "@/lib/cloudinary-errors";

export interface UploadedImageRef {
  cloudinaryPublicId: string;
  url: string;
}

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_EDGE_PX = 1600;
const MAX_BYTES = 1024 * 1024;

async function compressImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE_PX / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Canvas context unavailable");
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const targetType = file.type === "image/png" ? "image/png" : "image/webp";
  let quality = 0.85;
  let blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, targetType, quality),
  );

  while (blob && blob.size > MAX_BYTES && quality > 0.4) {
    quality -= 0.15;
    blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", quality),
    );
  }

  if (!blob || blob.size > MAX_BYTES) {
    throw new Error("Image exceeds 1 MB even after compression");
  }
  return blob;
}

export function ImageUploader({
  images,
  onChange,
  maxImages = 5,
}: {
  images: UploadedImageRef[];
  onChange: (next: UploadedImageRef[]) => void;
  maxImages?: number;
}): React.JSX.Element {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) {
      return;
    }
    if (images.length + files.length > maxImages) {
      setError(`You can upload at most ${maxImages} images.`);
      return;
    }

    setError(null);
    setIsUploading(true);
    try {
      const uploaded: UploadedImageRef[] = [];
      for (const file of files) {
        if (!ALLOWED_TYPES.has(file.type)) {
          throw new Error("Only JPG, PNG, and WebP images are supported.");
        }
        const compressed = await compressImage(file);
        const signRes = await fetch("/api/uploads/sign", { method: "POST" });
        const signJson = (await signRes.json()) as {
          ok: boolean;
          data?: {
            cloudName: string;
            apiKey: string;
            timestamp: number;
            folder: string;
            allowedFormats: string;
            signature: string;
          };
          error?: { message: string };
        };
        if (!signRes.ok || !signJson.ok || !signJson.data) {
          throw new Error(signJson.error?.message ?? "Failed to sign upload");
        }

        const form = new FormData();
        form.append(
          "file",
          compressed,
          compressed.type === "image/png" ? "upload.png" : "upload.webp",
        );
        form.append("api_key", signJson.data.apiKey);
        form.append("timestamp", String(signJson.data.timestamp));
        form.append("folder", signJson.data.folder);
        form.append("allowed_formats", signJson.data.allowedFormats);
        form.append("signature", signJson.data.signature);

        const cloudRes = await fetch(
          `https://api.cloudinary.com/v1_1/${signJson.data.cloudName}/image/upload`,
          { method: "POST", body: form },
        );
        const cloudData = (await cloudRes.json()) as {
          public_id?: string;
          secure_url?: string;
          error?: { message?: string };
        };
        if (!cloudRes.ok) {
          const providerReason = cloudData.error?.message
            ? redactCloudinaryApiKey(cloudData.error.message)
            : undefined;
          const reason = providerReason ?? `HTTP ${cloudRes.status}`;
          const credentialHint =
            cloudRes.status === 401
              ? " Verify the active Cloudinary credentials in the deployment environment."
              : "";
          throw new Error(`Cloudinary upload failed: ${reason}.${credentialHint}`);
        }
        if (!cloudData.public_id || !cloudData.secure_url) {
          throw new Error("Invalid Cloudinary response");
        }
        uploaded.push({
          cloudinaryPublicId: cloudData.public_id,
          url: cloudData.secure_url,
        });
      }
      onChange([...images, ...uploaded]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">
          Photos ({images.length}/{maxImages})
        </span>
        {images.length < maxImages ? (
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm font-medium hover:bg-[var(--bg-elevated)]">
            <ImagePlus className="h-4 w-4" strokeWidth={1.75} />
            <span>{isUploading ? "Uploading..." : "Add photos"}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={isUploading}
              onChange={(e) => {
                void handleFileSelect(e);
              }}
              className="sr-only"
            />
          </label>
        ) : null}
      </div>

      {error ? (
        <p role="alert" aria-live="polite" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}

      {images.length > 0 ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {images.map((img, index) => (
            <div
              key={img.cloudinaryPublicId}
              className="relative aspect-square overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
            >
              <Image
                src={img.url}
                alt={`Listing photo ${index + 1}`}
                fill
                sizes="120px"
                className="object-cover"
              />
              <button
                type="button"
                aria-label={`Remove photo ${index + 1}`}
                onClick={() => onChange(images.filter((_, i) => i !== index))}
                className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
