import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CountdownChip, formatCountdownLabel } from "@/components/countdown-chip";

describe("CountdownChip", () => {
  it("formats remaining hours/minutes and expired state", () => {
    const base = new Date("2026-12-13T00:00:00Z").getTime();
    expect(formatCountdownLabel("2026-12-13T02:30:00Z", base)).toBe("2h 30m left");
    expect(formatCountdownLabel("2026-12-12T23:00:00Z", base)).toBe("Expired");
  });

  it("renders nothing when expiresAt is null and renders Expired for past date", () => {
    const { container } = render(<CountdownChip expiresAt={null} />);
    expect(container).toBeEmptyDOMElement();

    render(<CountdownChip expiresAt="2020-01-01T00:00:00Z" />);
    expect(screen.getByText("Expired")).toBeInTheDocument();
  });
});
