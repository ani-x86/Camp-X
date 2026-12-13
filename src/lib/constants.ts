export const COLLEGE_DISPLAY_NAME =
  process.env.NEXT_PUBLIC_COLLEGE_NAME ?? "R. C. Patel Institute of Technology";

export const APP_TIMEZONE = "Asia/Kolkata";

export function formatSpotNameFromFilename(filename: string): string {
  const withoutExtension = filename.replace(/\.[^/.]+$/, "");
  return withoutExtension
    .split(/[-_]+/)
    .filter((segment) => segment.length > 0)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase())
    .join(" ");
}

export function formatStudentName(rawName: string): string {
  return rawName
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .filter((part) => part.length > 0)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}
