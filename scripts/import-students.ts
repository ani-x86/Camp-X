import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import argon2 from "argon2";
import { parseAndValidateStudentCsvs } from "../src/lib/import/student-csv";

const prisma = new PrismaClient();

function resolveDefaultCsvPath(filename: string): string {
  const candidates = [
    path.resolve(process.cwd(), "csv Datasets", filename),
    path.resolve(process.cwd(), "csv", filename),
    path.resolve(process.cwd(), "dataset", filename),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0] ?? path.resolve(process.cwd(), "csv Datasets", filename);
}

function parseCliArgs(argv: string[]): {
  profilePath: string;
  credentialsPath: string;
  resetPrns: Set<string>;
} {
  let profilePath = resolveDefaultCsvPath("student-profile.csv");
  let credentialsPath = resolveDefaultCsvPath("credentials.csv");
  const resetPrns = new Set<string>();

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--profile" && argv[i + 1]) {
      profilePath = path.resolve(process.cwd(), argv[i + 1] ?? "");
      i += 1;
    } else if (arg === "--credentials" && argv[i + 1]) {
      credentialsPath = path.resolve(process.cwd(), argv[i + 1] ?? "");
      i += 1;
    } else if (arg === "--reset-passwords" && argv[i + 1]) {
      const prns = (argv[i + 1] ?? "")
        .split(",")
        .map((p) => p.trim())
        .filter((p) => p.length > 0);
      for (const prn of prns) {
        resetPrns.add(prn);
      }
      i += 1;
    }
  }

  return { profilePath, credentialsPath, resetPrns };
}

async function main(): Promise<void> {
  const { profilePath, credentialsPath, resetPrns } = parseCliArgs(process.argv.slice(2));

  if (!fs.existsSync(profilePath)) {
    throw new Error(`Profile CSV not found: ${profilePath}`);
  }
  if (!fs.existsSync(credentialsPath)) {
    throw new Error(`Credentials CSV not found: ${credentialsPath}`);
  }

  const profileCsv = fs.readFileSync(profilePath, "utf8");
  const credentialsCsv = fs.readFileSync(credentialsPath, "utf8");

  const validation = parseAndValidateStudentCsvs(profileCsv, credentialsCsv);
  if (!validation.ok) {
    console.error("CSV validation failed. No database changes were applied:");
    for (const err of validation.errors) {
      console.error(`  [${err.file}] row ${err.rowNumber} (PRN ${err.prn || "?"}): ${err.reason}`);
    }
    process.exitCode = 1;
    return;
  }

  const rows = validation.rows;
  const hashedPasswords = new Map<string, string>();
  for (const row of rows) {
    const hash = await argon2.hash(row.initialPassword, { type: argon2.argon2id });
    hashedPasswords.set(row.prn, hash);
  }

  let created = 0;
  let updated = 0;
  let unchanged = 0;
  const branchIds = new Map<string, number>();
  const guardianIds = new Map<string, number>();

  await prisma.$transaction(
    async (tx) => {
      const uniqueBranches = new Map<string, string>();
      const uniqueGuardians = new Set<string>();
      for (const row of rows) {
        uniqueBranches.set(row.branchCode, row.branchName);
        uniqueGuardians.add(row.localGuardianName);
      }

      for (const [code, name] of uniqueBranches.entries()) {
        const branch = await tx.branch.upsert({
          where: { code },
          update: { name },
          create: { code, name },
        });
        branchIds.set(code, branch.id);
      }

      for (const name of uniqueGuardians) {
        const guardian = await tx.localGuardian.upsert({
          where: { name },
          update: {},
          create: { name },
        });
        guardianIds.set(name, guardian.id);
      }

      const existingUsers = await tx.user.findMany({
        where: { prn: { in: rows.map((r) => r.prn) } },
        select: {
          id: true,
          prn: true,
          fullName: true,
          rollNo: true,
          branchId: true,
          year: true,
          joinYear: true,
          endYear: true,
          collegeName: true,
          localGuardianId: true,
        },
      });
      const existingByPrn = new Map(existingUsers.map((u) => [u.prn, u]));

      const toCreate: Array<{
        prn: string;
        fullName: string;
        rollNo: number;
        branchId: number;
        year: number;
        joinYear: number;
        endYear: number;
        collegeName: string;
        localGuardianId: number;
        passwordHash: string;
        mustChangePassword: boolean;
        role: "student";
      }> = [];

      for (const row of rows) {
        const branchId = branchIds.get(row.branchCode);
        const guardianId = guardianIds.get(row.localGuardianName);
        const passwordHash = hashedPasswords.get(row.prn);
        if (branchId === undefined || guardianId === undefined || !passwordHash) {
          throw new Error(`Missing lookup or hash for PRN ${row.prn}`);
        }

        const existing = existingByPrn.get(row.prn);
        if (!existing) {
          toCreate.push({
            prn: row.prn,
            fullName: row.fullName,
            rollNo: row.rollNo,
            branchId,
            year: row.year,
            joinYear: row.joinYear,
            endYear: row.endYear,
            collegeName: row.collegeName,
            localGuardianId: guardianId,
            passwordHash,
            mustChangePassword: true,
            role: "student",
          });
          created += 1;
          continue;
        }

        const isResetRequested = resetPrns.has(row.prn);
        const academicChanged =
          existing.fullName !== row.fullName ||
          existing.rollNo !== row.rollNo ||
          existing.branchId !== branchId ||
          existing.year !== row.year ||
          existing.joinYear !== row.joinYear ||
          existing.endYear !== row.endYear ||
          existing.collegeName !== row.collegeName ||
          existing.localGuardianId !== guardianId;

        if (!academicChanged && !isResetRequested) {
          unchanged += 1;
          continue;
        }

        await tx.user.update({
          where: { prn: row.prn },
          data: {
            fullName: row.fullName,
            rollNo: row.rollNo,
            branchId,
            year: row.year,
            joinYear: row.joinYear,
            endYear: row.endYear,
            collegeName: row.collegeName,
            localGuardianId: guardianId,
            ...(isResetRequested
              ? {
                  passwordHash,
                  mustChangePassword: true,
                  tokenVersion: { increment: 1 },
                }
              : {}),
          },
        });

        if (isResetRequested) {
          await tx.auditLog.create({
            data: {
              action: "admin.password_reset_import",
              target: `user:${existing.id}`,
              meta: { prn: row.prn },
            },
          });
        }

        updated += 1;
      }

      if (toCreate.length > 0) {
        await tx.user.createMany({ data: toCreate });
      }
    },
    { timeout: 60000, maxWait: 10000 },
  );

  const byBranchYear = new Map<string, number>();
  for (const row of rows) {
    const key = `${row.branchCode} Year ${row.year}`;
    byBranchYear.set(key, (byBranchYear.get(key) ?? 0) + 1);
  }

  console.log("Student import complete:");
  console.log(`  Users created:   ${created}`);
  console.log(`  Users updated:   ${updated}`);
  console.log(`  Users unchanged: ${unchanged}`);
  console.log(`  Branches:        ${branchIds.size}`);
  console.log(`  Local guardians: ${guardianIds.size}`);
  for (const [group, count] of byBranchYear.entries()) {
    console.log(`  ${group}: ${count}`);
  }
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown import error";
    console.error(`Import failed: ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
