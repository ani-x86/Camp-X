import { describe, expect, it } from "vitest";
import { isWithinCampusMeetupWindow } from "@/lib/validators/trade";

describe("meetup window validator", () => {
  const now = new Date("2026-12-13T04:00:00Z"); // 09:30 IST

  it("accepts future time within 7 days and 08:00–18:00 IST", () => {
    const valid = new Date("2026-12-14T06:30:00Z"); // 12:00 IST next day
    expect(isWithinCampusMeetupWindow(valid, now)).toBe(true);
  });

  it("rejects past times and times beyond 7 days", () => {
    expect(isWithinCampusMeetupWindow(new Date("2026-12-13T03:00:00Z"), now)).toBe(false);
    expect(isWithinCampusMeetupWindow(new Date("2026-12-22T06:30:00Z"), now)).toBe(false);
  });

  it("rejects times outside 08:00–18:00 IST", () => {
    const tooEarly = new Date("2026-12-14T01:30:00Z"); // 07:00 IST
    const tooLate = new Date("2026-12-14T13:30:00Z"); // 19:00 IST
    expect(isWithinCampusMeetupWindow(tooEarly, now)).toBe(false);
    expect(isWithinCampusMeetupWindow(tooLate, now)).toBe(false);
  });
});
