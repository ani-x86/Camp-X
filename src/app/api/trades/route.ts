import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isOnboardedUser } from "@/lib/authz";
import { getUserTrades } from "@/lib/services/trade-service";
import { err } from "@/lib/types/result";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const user = await getSessionUser();
  if (!isOnboardedUser(user)) {
    return NextResponse.json(err("UNAUTHORIZED", "Authentication required"), {
      status: 401,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const tab = request.nextUrl.searchParams.get("tab") ?? "active";
  const result = await getUserTrades(user, tab);
  return NextResponse.json(result, {
    status: result.ok ? 200 : 400,
    headers: { "Cache-Control": "no-store" },
  });
}
