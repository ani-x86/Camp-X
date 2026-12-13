import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import { KPI_EVENT_TYPES } from "@/lib/kpi";

describe("Phase 6 KPI & PWA manifest", () => {
  it("tracks all PRD §8 privacy-light KPI event types", () => {
    expect(KPI_EVENT_TYPES).toEqual([
      "onboarding_completed",
      "listing_created",
      "grab",
      "leave",
      "meetup_confirmed",
      "trade_completed",
      "trade_expired",
    ]);
  });

  it("provides a valid standalone PWA manifest", () => {
    const m = manifest();
    expect(m.name).toContain("CampX");
    expect(m.display).toBe("standalone");
    expect(m.start_url).toBe("/dashboard");
  });
});
