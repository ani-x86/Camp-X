import type { UserRole } from "@prisma/client";
import { formatStudentName } from "@/lib/constants";
import type { UserOwnProfileRow } from "@/lib/db/users";

export interface OwnProfileDto {
  id: string;
  prn: string;
  fullName: string;
  rollNo: number;
  branchCode: string;
  branchName: string;
  year: number;
  joinYear: number;
  endYear: number;
  collegeName: string;
  localGuardianName: string | null;
  phone: string | null;
  role: UserRole;
  mustChangePassword: boolean;
}

export function toOwnProfileDto(row: UserOwnProfileRow): OwnProfileDto {
  return {
    id: row.id,
    prn: row.prn,
    fullName: formatStudentName(row.fullName),
    rollNo: row.rollNo,
    branchCode: row.branch.code,
    branchName: row.branch.name,
    year: row.year,
    joinYear: row.joinYear,
    endYear: row.endYear,
    collegeName: row.collegeName,
    localGuardianName: row.localGuardian?.name ?? null,
    phone: row.phone,
    role: row.role,
    mustChangePassword: row.mustChangePassword,
  };
}
