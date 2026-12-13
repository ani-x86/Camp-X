import { parse } from "csv-parse/sync";

export interface StudentImportRow {
  rowNumber: number;
  prn: string;
  fullName: string;
  rollNo: number;
  branchCode: string;
  branchName: string;
  year: number;
  joinYear: number;
  endYear: number;
  localGuardianName: string;
  collegeName: string;
  initialPassword: string;
}

export interface ImportValidationError {
  file: "profile" | "credentials";
  rowNumber: number;
  prn: string;
  reason: string;
}

export interface ParsedImportResult {
  ok: true;
  rows: StudentImportRow[];
}

export interface FailedImportResult {
  ok: false;
  errors: ImportValidationError[];
}

const PRN_REGEX = /^[0-9]{9}$/;
const BATCH_REGEX = /^([0-9]{4})-([0-9]{4})$/;
const BRANCH_REGEX = /^(.+?)\s*\(([A-Za-z0-9_-]+)\)$/;

const YEAR_MAP: Array<[RegExp, number]> = [
  [/^First Year \(FY\)$/i, 1],
  [/^Second Year \(SY\)$/i, 2],
  [/^Third Year \(TY\)$/i, 3],
  [/^Final Year \(.+\)$/i, 4],
];

function normalizeSpaces(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function parseCurrentYear(label: string): number | null {
  const normalized = normalizeSpaces(label);
  for (const [pattern, year] of YEAR_MAP) {
    if (pattern.test(normalized)) {
      return year;
    }
  }
  return null;
}

export function parseBatch(batch: string): { joinYear: number; endYear: number } | null {
  const match = BATCH_REGEX.exec(normalizeSpaces(batch));
  if (!match || !match[1] || !match[2]) {
    return null;
  }
  const joinYear = Number.parseInt(match[1], 10);
  const endYear = Number.parseInt(match[2], 10);
  if (endYear <= joinYear) {
    return null;
  }
  return { joinYear, endYear };
}

export function parseBranch(branch: string): { name: string; code: string } | null {
  const match = BRANCH_REGEX.exec(normalizeSpaces(branch));
  if (!match || !match[1] || !match[2]) {
    return null;
  }
  return {
    name: normalizeSpaces(match[1]),
    code: match[2].toUpperCase(),
  };
}

export function parseAndValidateStudentCsvs(
  profileCsv: string,
  credentialsCsv: string,
): ParsedImportResult | FailedImportResult {
  const errors: ImportValidationError[] = [];

  const profileRecords = parse(profileCsv, {
    columns: true,
    bom: true,
    trim: true,
    skip_empty_lines: true,
  }) as Array<Record<string, string>>;

  const credentialRecords = parse(credentialsCsv, {
    columns: true,
    bom: true,
    trim: true,
    skip_empty_lines: true,
  }) as Array<Record<string, string>>;

  const seenProfilePrns = new Set<string>();
  const seenRollNos = new Set<number>();
  const profileMap = new Map<
    string,
    Omit<StudentImportRow, "initialPassword">
  >();

  profileRecords.forEach((record, index) => {
    const rowNumber = index + 2;
    const prn = (record["PRN"] ?? "").trim();
    const rawFullName = record["Full Name"] ?? "";
    const fullName = normalizeSpaces(rawFullName);
    const rawRollNo = (record["Roll No"] ?? "").trim();
    const rawBranch = record["Branch"] ?? "";
    const rawYear = record["Current Year"] ?? "";
    const rawBatch = record["Batch"] ?? "";
    const localGuardianName = normalizeSpaces(record["LG Name"] ?? "");
    const collegeName = normalizeSpaces(record["College Name"] ?? "");

    if (!PRN_REGEX.test(prn)) {
      errors.push({ file: "profile", rowNumber, prn, reason: "Invalid PRN (must be 9 digits)" });
      return;
    }
    if (seenProfilePrns.has(prn)) {
      errors.push({ file: "profile", rowNumber, prn, reason: "Duplicate PRN in profile CSV" });
      return;
    }
    seenProfilePrns.add(prn);

    if (!fullName) {
      errors.push({ file: "profile", rowNumber, prn, reason: "Missing Full Name" });
    }

    const rollNo = Number.parseInt(rawRollNo, 10);
    if (!Number.isInteger(rollNo) || rollNo <= 0 || String(rollNo) !== rawRollNo) {
      errors.push({ file: "profile", rowNumber, prn, reason: "Invalid Roll No" });
    } else if (seenRollNos.has(rollNo)) {
      errors.push({ file: "profile", rowNumber, prn, reason: "Duplicate Roll No" });
    } else {
      seenRollNos.add(rollNo);
    }

    const parsedBranch = parseBranch(rawBranch);
    if (!parsedBranch) {
      errors.push({ file: "profile", rowNumber, prn, reason: "Invalid Branch format" });
    }

    const year = parseCurrentYear(rawYear);
    if (year === null) {
      errors.push({ file: "profile", rowNumber, prn, reason: "Invalid Current Year label" });
    }

    const parsedBatch = parseBatch(rawBatch);
    if (!parsedBatch) {
      errors.push({ file: "profile", rowNumber, prn, reason: "Invalid Batch format" });
    }

    if (!localGuardianName) {
      errors.push({ file: "profile", rowNumber, prn, reason: "Missing LG Name" });
    }
    if (!collegeName) {
      errors.push({ file: "profile", rowNumber, prn, reason: "Missing College Name" });
    }

    if (
      fullName &&
      Number.isInteger(rollNo) &&
      rollNo > 0 &&
      parsedBranch &&
      year !== null &&
      parsedBatch &&
      localGuardianName &&
      collegeName
    ) {
      profileMap.set(prn, {
        rowNumber,
        prn,
        fullName,
        rollNo,
        branchCode: parsedBranch.code,
        branchName: parsedBranch.name,
        year,
        joinYear: parsedBatch.joinYear,
        endYear: parsedBatch.endYear,
        localGuardianName,
        collegeName,
      });
    }
  });

  const seenCredPrns = new Set<string>();
  const credMap = new Map<string, { rowNumber: number; name: string; password: string }>();

  credentialRecords.forEach((record, index) => {
    const rowNumber = index + 2;
    const prn = (record["PRN"] ?? "").trim();
    const name = normalizeSpaces(record["Name"] ?? "");
    const password = (record["Password"] ?? "").trim();

    if (!PRN_REGEX.test(prn)) {
      errors.push({ file: "credentials", rowNumber, prn, reason: "Invalid PRN (must be 9 digits)" });
      return;
    }
    if (seenCredPrns.has(prn)) {
      errors.push({ file: "credentials", rowNumber, prn, reason: "Duplicate PRN in credentials CSV" });
      return;
    }
    seenCredPrns.add(prn);

    if (!name) {
      errors.push({ file: "credentials", rowNumber, prn, reason: "Missing Name" });
    }
    if (!password) {
      errors.push({ file: "credentials", rowNumber, prn, reason: "Missing Password" });
    }

    const profile = profileMap.get(prn);
    if (!profile && seenProfilePrns.has(prn) === false) {
      errors.push({
        file: "credentials",
        rowNumber,
        prn,
        reason: "PRN present in credentials CSV but missing in profile CSV",
      });
      return;
    }

    if (profile && name.toLowerCase() !== profile.fullName.toLowerCase()) {
      errors.push({
        file: "credentials",
        rowNumber,
        prn,
        reason: "Name in credentials CSV does not match Full Name in profile CSV",
      });
    }

    if (name && password) {
      credMap.set(prn, { rowNumber, name, password });
    }
  });

  for (const [prn, profile] of profileMap.entries()) {
    if (!seenCredPrns.has(prn)) {
      errors.push({
        file: "profile",
        rowNumber: profile.rowNumber,
        prn,
        reason: "PRN present in profile CSV but missing in credentials CSV",
      });
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const rows: StudentImportRow[] = [];
  for (const [prn, profile] of profileMap.entries()) {
    const cred = credMap.get(prn);
    if (!cred) {
      continue;
    }
    rows.push({
      ...profile,
      initialPassword: cred.password,
    });
  }

  return { ok: true, rows };
}
