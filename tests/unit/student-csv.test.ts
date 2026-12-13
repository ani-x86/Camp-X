import { describe, expect, it } from "vitest";
import {
  parseAndValidateStudentCsvs,
  parseBatch,
  parseBranch,
  parseCurrentYear,
} from "@/lib/import/student-csv";

const VALID_PROFILE = [
  "Full Name,PRN,Roll No,Branch,Current Year,Batch,LG Name,College Name",
  "DOE JOHN ALEX,241107001,1,Artificial Intelligence and Machine Learning (AIML),Third Year (TY),2024-2028,P.B.Baviskar,R.C.Patil Institute of Technology Shirpur",
].join("\n");

const VALID_CREDS = [
  "Name,PRN,Password",
  "DOE JOHN ALEX,241107001,SecretPass#123",
].join("\n");

describe("student CSV parsers", () => {
  it("parses year labels, batch years, and branch code/name", () => {
    expect(parseCurrentYear("Third Year (TY)")).toBe(3);
    expect(parseCurrentYear("Unknown")).toBeNull();
    expect(parseBatch("2024-2028")).toEqual({ joinYear: 2024, endYear: 2028 });
    expect(parseBatch("2028-2024")).toBeNull();
    expect(parseBranch("Artificial Intelligence and Machine Learning (AIML)")).toEqual({
      name: "Artificial Intelligence and Machine Learning",
      code: "AIML",
    });
  });

  it("validates matching profile and credentials CSVs", () => {
    const result = parseAndValidateStudentCsvs(VALID_PROFILE, VALID_CREDS);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.rows).toHaveLength(1);
      expect(result.rows[0]?.prn).toBe("241107001");
      expect(result.rows[0]?.branchCode).toBe("AIML");
    }
  });

  it("aborts with row-level errors and never leaks passwords", () => {
    const badCreds = [
      "Name,PRN,Password",
      "WRONG NAME,241107001,TopSecret#999",
    ].join("\n");

    const result = parseAndValidateStudentCsvs(VALID_PROFILE, badCreds);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0]?.rowNumber).toBe(2);
      expect(result.errors[0]?.prn).toBe("241107001");
      expect(JSON.stringify(result.errors)).not.toContain("TopSecret#999");
    }
  });

  it("rejects mismatched PRN sets between files", () => {
    const missingPrnCreds = ["Name,PRN,Password"].join("\n");
    const result = parseAndValidateStudentCsvs(VALID_PROFILE, missingPrnCreds);
    expect(result.ok).toBe(false);
  });
});
