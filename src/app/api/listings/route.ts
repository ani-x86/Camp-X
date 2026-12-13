import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isOnboardedUser } from "@/lib/authz";
import { getDashboardListings } from "@/lib/services/listing-service";
import { err } from "@/lib/types/result";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const user = await getSessionUser();
  if (!isOnboardedUser(user)) {
    return NextResponse.json(err("UNAUTHORIZED", "Authentication required"), {
      status: 401,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const { searchParams } = request.nextUrl;
  const rawQuery: Record<string, string> = {};
  for (const key of ["cursor", "q", "category", "min", "max", "limit"]) {
    const val = searchParams.get(key);
    if (val !== null && val !== "") {
      rawQuery[key] = val;
    }
  }

  const result = await getDashboardListings(user, rawQuery);
  return NextResponse.json(result, {
    status: result.ok ? 200 : 400,
    headers: { "Cache-Control": "no-store" },
  });
}
