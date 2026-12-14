import { describe, expect, it } from "vitest";
import { validateEnv } from "@/lib/env";

const validEnv = {
  NODE_ENV: "test",
  DATABASE_URL: "postgresql://user:pass@localhost:5432/campx",
  DIRECT_URL: "postgresql://user:pass@localhost:5432/campx",
  JWT_SECRET: "a".repeat(32),
  CLOUDINARY_CLOUD_NAME: "campx",
  CLOUDINARY_API_KEY: "key",
  CLOUDINARY_API_SECRET: "secret",
  UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
  UPSTASH_REDIS_REST_TOKEN: "token",
  CRON_SECRET: "cron-secret-123456",
};

describe("validateEnv", () => {
  it("accepts a complete valid environment", () => {
    const parsed = validateEnv(validEnv);
    expect(parsed.APP_TIMEZONE).toBe("Asia/Kolkata");
    expect(parsed.NEXT_PUBLIC_COLLEGE_NAME).toBe("R. C. Patel Institute of Technology");
  });

  it("rejects a short JWT_SECRET", () => {
    expect(() => validateEnv({ ...validEnv, JWT_SECRET: "too-short" })).toThrow(/JWT_SECRET/);
  });

  it("rejects missing DATABASE_URL", () => {
    expect(() => validateEnv({ ...validEnv, DATABASE_URL: "" })).toThrow(/DATABASE_URL/);
  });

  it("accepts CLOUDINARY_URL without individual Cloudinary credentials", () => {
    const {
      CLOUDINARY_CLOUD_NAME: _cloudName,
      CLOUDINARY_API_KEY: _apiKey,
      CLOUDINARY_API_SECRET: _apiSecret,
      ...envWithoutIndividualCredentials
    } = validEnv;

    expect(
      validateEnv({
        ...envWithoutIndividualCredentials,
        CLOUDINARY_URL: "cloudinary://key:secret@campx",
      }).CLOUDINARY_URL,
    ).toBe("cloudinary://key:secret@campx");
  });

  it("rejects environments with no Cloudinary credentials", () => {
    const {
      CLOUDINARY_CLOUD_NAME: _cloudName,
      CLOUDINARY_API_KEY: _apiKey,
      CLOUDINARY_API_SECRET: _apiSecret,
      ...envWithoutCloudinaryCredentials
    } = validEnv;

    expect(() => validateEnv(envWithoutCloudinaryCredentials)).toThrow(/CLOUDINARY_URL/);
  });
});
