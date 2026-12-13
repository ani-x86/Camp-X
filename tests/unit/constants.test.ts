import { describe, expect, it } from "vitest";
import { formatSpotNameFromFilename, formatStudentName } from "@/lib/constants";

describe("formatSpotNameFromFilename", () => {
  it("converts snake_case and kebab-case filenames to Title Case", () => {
    expect(formatSpotNameFromFilename("01_college_campus_building_3_4.png")).toBe(
      "01 College Campus Building 3 4",
    );
    expect(formatSpotNameFromFilename("main-canteen.webp")).toBe("Main Canteen");
  });
});

describe("formatStudentName", () => {
  it("normalizes uppercase surname-first names to Title Case", () => {
    expect(formatStudentName("  MALI   AADITYA DILIP ")).toBe("Mali Aaditya Dilip");
  });
});
