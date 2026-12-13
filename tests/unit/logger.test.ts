import { describe, expect, it } from "vitest";
import { scrubSensitiveFields } from "@/lib/logger";

describe("logger PII scrubbing", () => {
  it("redacts phone, prn, passwordHash, token, and guardian fields", () => {
    const scrubbed = scrubSensitiveFields({
      userId: "u-1",
      phone: "+919876543210",
      prn: "241107001",
      passwordHash: "secret",
      nested: {
        token: "jwt-123",
        guardian: "P.B.Baviskar",
      },
    });

    expect(scrubbed).toEqual({
      userId: "u-1",
      phone: "[REDACTED]",
      prn: "[REDACTED]",
      passwordHash: "[REDACTED]",
      nested: {
        token: "[REDACTED]",
        guardian: "[REDACTED]",
      },
    });
  });
});
