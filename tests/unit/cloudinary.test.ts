// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  getCloudinaryCredentials,
  parseCloudinaryUrl,
  signCloudinaryParams,
  toCloudinaryThumbUrl,
} from "@/lib/cloudinary";
import { redactCloudinaryApiKey } from "@/lib/cloudinary-errors";
import { validateEnv } from "@/lib/env";

const baseEnv = {
  NODE_ENV: "test",
  DATABASE_URL: "postgresql://user:pass@localhost:5432/campx",
  DIRECT_URL: "postgresql://user:pass@localhost:5432/campx",
  JWT_SECRET: "a".repeat(32),
  UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
  UPSTASH_REDIS_REST_TOKEN: "token",
  CRON_SECRET: "cron-secret-123456",
};

describe("cloudinary helpers", () => {
  it("uses CLOUDINARY_URL credentials when both formats are configured", () => {
    const env = validateEnv({
      ...baseEnv,
      CLOUDINARY_URL: "cloudinary://url-key:url-secret@url-cloud",
      CLOUDINARY_CLOUD_NAME: "split-cloud",
      CLOUDINARY_API_KEY: "split-key",
      CLOUDINARY_API_SECRET: "split-secret",
    });

    expect(getCloudinaryCredentials(env)).toEqual({
      cloudName: "url-cloud",
      apiKey: "url-key",
      apiSecret: "url-secret",
    });
  });

  it("decodes credentials in CLOUDINARY_URL", () => {
    expect(parseCloudinaryUrl("cloudinary://key:secret%3Apart@campx")).toEqual({
      cloudName: "campx",
      apiKey: "key",
      apiSecret: "secret:part",
    });
  });

  it("rejects malformed CLOUDINARY_URL values", () => {
    expect(() => parseCloudinaryUrl("https://example.com")).toThrow(/CLOUDINARY_URL/);
  });

  it("redacts API keys from Cloudinary error messages", () => {
    expect(redactCloudinaryApiKey('Invalid api_key 123456789012345"')).toBe(
      'Invalid api_key [redacted]"',
    );
  });

  it("computes deterministic SHA-1 signature sorted by parameter key", () => {
    const sig = signCloudinaryParams(
      { timestamp: 1700000000, folder: "campx/listings", allowed_formats: "jpg,png,webp" },
      "my-secret",
    );
    expect(sig).toMatch(/^[a-f0-9]{40}$/);
    const sigSame = signCloudinaryParams(
      { allowed_formats: "jpg,png,webp", folder: "campx/listings", timestamp: 1700000000 },
      "my-secret",
    );
    expect(sig).toBe(sigSame);
  });

  it("injects f_auto,q_auto,w_<width> into Cloudinary upload URLs", () => {
    const out = toCloudinaryThumbUrl(
      "https://res.cloudinary.com/demo/image/upload/v1/campx/listings/a.jpg",
      480,
    );
    expect(out).toBe(
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_480,c_limit/v1/campx/listings/a.jpg",
    );
  });
});
