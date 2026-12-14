import crypto from "node:crypto";
import { getEnv, type ServerEnv } from "@/lib/env";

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

export interface CloudinaryCredentials {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

export function parseCloudinaryUrl(connectionString: string): CloudinaryCredentials {
  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error("CLOUDINARY_URL must be a valid cloudinary:// connection string");
  }

  let apiKey: string;
  let apiSecret: string;
  try {
    apiKey = decodeURIComponent(url.username);
    apiSecret = decodeURIComponent(url.password);
  } catch {
    throw new Error("CLOUDINARY_URL contains invalid encoded credentials");
  }

  if (url.protocol !== "cloudinary:" || !url.hostname || !apiKey || !apiSecret) {
    throw new Error("CLOUDINARY_URL must include an API key, API secret, and cloud name");
  }

  return { cloudName: url.hostname, apiKey, apiSecret };
}

export function getCloudinaryCredentials(env: ServerEnv = getEnv()): CloudinaryCredentials {
  if (env.CLOUDINARY_URL) {
    return parseCloudinaryUrl(env.CLOUDINARY_URL);
  }

  const {
    CLOUDINARY_CLOUD_NAME: cloudName,
    CLOUDINARY_API_KEY: apiKey,
    CLOUDINARY_API_SECRET: apiSecret,
  } = env;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      "Set CLOUDINARY_URL or all of CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET",
    );
  }
  return { cloudName, apiKey, apiSecret };
}

export function signCloudinaryParams(
  params: Record<string, string | number>,
  apiSecret: string,
): string {
  const sorted = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");

  return crypto.createHash("sha1").update(`${sorted}${apiSecret}`).digest("hex");
}

export function createListingUploadSignature(
  nowSeconds = Math.floor(Date.now() / 1000),
): SignedUploadParams {
  const credentials = getCloudinaryCredentials();
  const folder = LISTING_UPLOAD_FOLDER;
  const allowedFormats = "jpg,png,webp";

  const signature = signCloudinaryParams(
    {
      allowed_formats: allowedFormats,
      folder,
      timestamp: nowSeconds,
    },
    credentials.apiSecret,
  );

  return {
    cloudName: credentials.cloudName,
    apiKey: credentials.apiKey,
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
  const credentials = getCloudinaryCredentials();
  const timestamp = Math.floor(Date.now() / 1000);
  let deleted = 0;

  for (const publicId of publicIds) {
    const signature = signCloudinaryParams(
      { public_id: publicId, timestamp },
      credentials.apiSecret,
    );
    const body = new URLSearchParams({
      public_id: publicId,
      api_key: credentials.apiKey,
      timestamp: String(timestamp),
      signature,
    });
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${credentials.cloudName}/image/destroy`,
      { method: "POST", body },
    );
    if (res.ok) {
      deleted += 1;
    }
  }

  return deleted;
}
