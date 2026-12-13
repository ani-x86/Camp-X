// @vitest-environment node
import { describe, expect, it } from "vitest";
import { signCloudinaryParams, toCloudinaryThumbUrl } from "@/lib/cloudinary";

describe("cloudinary helpers", () => {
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
