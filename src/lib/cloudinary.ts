import crypto from "node:crypto";
import { getEnv } from "@/lib/env";

export const LISTING_UPLOAD_FOLDER = "campx/listings";
export const MAX_IMAGE_BYTES = 1024 * 1024;
export const ALLOWED_IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export interface SignedUploadParams {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  allowedFormats: string;
  signature: string;
}

export function signCloudinaryParams(
  params: Record<string, string | number>,
  apiSecret: string,
): string {
  const sorted = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");

  return crypto
    .createHash("sha1")
    .update(`${sorted}${apiSecret}`)
    .digest("hex");
}

export function createListingUploadSignature(nowSeconds = Math.floor(Date.now() / 1000)): SignedUploadParams {
  const env = getEnv();
  const folder = LISTING_UPLOAD_FOLDER;
  const allowedFormats = "jpg,png,webp";

  const signature = signCloudinaryParams(
    {
      allowed_formats: allowedFormats,
      folder,
      timestamp: nowSeconds,
    },
    env.CLOUDINARY_API_SECRET,
  );

  return {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    timestamp: nowSeconds,
    folder,
    allowedFormats,
    signature,
  };
}

export function toCloudinaryThumbUrl(url: string, width = 480): string {
  if (!url.includes("res.cloudinary.com") || !url.includes("/upload/")) {
    return url;
  }
  return url.replace("/upload/", `/upload/f_auto,q_auto,w_${width},c_limit/`);
}

export async function deleteCloudinaryAssets(publicIds: string[]): Promise<number> {
  if (publicIds.length === 0) {
    return 0;
  }
  const env = getEnv();
  const timestamp = Math.floor(Date.now() / 1000);
  let deleted = 0;

  for (const publicId of publicIds) {
    const signature = signCloudinaryParams(
      { public_id: publicId, timestamp },
      env.CLOUDINARY_API_SECRET,
    );
    const body = new URLSearchParams({
      public_id: publicId,
      api_key: env.CLOUDINARY_API_KEY,
      timestamp: String(timestamp),
      signature,
    });
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/destroy`,
      { method: "POST", body },
    );
    if (res.ok) {
      deleted += 1;
    }
  }

  return deleted;
}
